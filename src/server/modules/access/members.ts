import "server-only"
import { format } from "date-fns"
import { z } from "zod"
import {
  accessLevels,
  defaultTrainerSwitches,
  modules,
  roles,
  trainerPermissions,
  type AccessLevel,
  type ModuleKey,
  type TrainerPermissionKey,
} from "@/lib/rbac"
import { phone } from "@/lib/validators/people"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import {
  canManageAccess,
  requireAccessManager,
  requirePermission,
} from "@/server/guards/guards"
import { hasLogin, inviteLogin } from "@/server/people/logins"

// Settings › User access: every login in the institute, its role, whether it
// may sign in, per-module overrides of the role, and a trainer's switches.
// Office staff can also be added here directly with a role; trainers,
// students and parents are added from their own pages, which make their
// records too. Permission row: "users" (Users & roles).
//
// Safety rules: only a super admin or admin changes anything here; nobody changes their own access (no self-promotion, no
// locking yourself out); super admin is neither given nor edited here; a
// trainer's or parent's login keeps its role, because it belongs to that
// trainer or parent record.

export type MemberStatus = "Active" | "Invited" | "Deactivated"

export type MemberRow = {
  id: string
  name: string
  email: string
  phone: string
  /** Role key; a custom role's key starts with "custom_". */
  role: string
  roleLabel: string
  status: MemberStatus
  twoFactor: boolean
  lastLogin: string
  overrides: Partial<Record<ModuleKey, AccessLevel>>
  switches: Record<TrainerPermissionKey, boolean>
  /** Codes of a trainer's batches (their switches apply only there). */
  batches: string[]
  /** What this login belongs to; trainer and parent logins keep their role. */
  linkedTo: "trainer" | "parent" | "staff" | null
  /** False for super admin, the viewer's own login, and a viewer who is no admin. */
  editable: boolean
  overrideCount: number
}

const statusLabel = {
  ACTIVE: "Active",
  INVITED: "Invited",
  DEACTIVATED: "Deactivated",
} as const
/** The built-in label, or the custom role's own name. */
const roleLabel = (role: { key: string; label: string }) =>
  roles.find((r) => r.key === role.key)?.label ?? role.label

/** Roles that come with a record of their own (and its page). */
const recordRoles = {
  trainer: "Trainers",
  student: "Students",
  parent: "Parents",
} as const
const isRecordRole = (key: string): key is keyof typeof recordRoles =>
  key in recordRoles

export async function listMembers(ctx: Context): Promise<MemberRow[]> {
  await requirePermission(ctx, "users", "view")
  const canManage = await canManageAccess(ctx)
  const rows = await ctx.db.user.findMany({
    // Record-only staff (a guard, a peon) have no login to manage.
    where: { status: { not: "NO_LOGIN" } },
    orderBy: { name: "asc" },
    include: {
      role: { select: { key: true, label: true } },
      account: { select: { twoFactorEnabled: true } },
      permissions: {
        select: { level: true, permission: { select: { key: true } } },
      },
      switches: { select: { key: true, enabled: true } },
      trainer: {
        select: {
          id: true,
          batches: { select: { batch: { select: { code: true } } } },
        },
      },
      guardian: { select: { id: true } },
      staff: { select: { id: true } },
    },
  })
  const defaults = defaultTrainerSwitches()
  return rows.filter(hasLogin).map((u) => {
    const overrides = Object.fromEntries(
      u.permissions.map((p) => [p.permission.key, p.level.toLowerCase()]),
    ) as Partial<Record<ModuleKey, AccessLevel>>
    const switches = {
      ...defaults,
      ...Object.fromEntries(u.switches.map((s) => [s.key, s.enabled])),
    }
    const changedSwitches = trainerPermissions.filter(
      (p) => switches[p.key] !== defaults[p.key],
    ).length
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone ?? "",
      role: u.role.key,
      roleLabel: roleLabel(u.role),
      status: statusLabel[u.status],
      twoFactor: !!u.account?.twoFactorEnabled,
      lastLogin: u.lastLoginAt
        ? format(u.lastLoginAt, "dd MMM yyyy, HH:mm")
        : "Never",
      overrides,
      switches,
      batches: u.trainer?.batches.map((b) => b.batch.code) ?? [],
      linkedTo: u.trainer
        ? "trainer"
        : u.guardian
          ? "parent"
          : u.staff
            ? "staff"
            : null,
      editable:
        canManage &&
        u.role.key !== "super_admin" &&
        u.id !== ctx.viewer?.membershipId,
      overrideCount:
        Object.keys(overrides).length +
        (u.role.key === "trainer" ? changedSwitches : 0),
    }
  })
}

const moduleKeys = modules.map((m) => m.key) as [ModuleKey, ...ModuleKey[]]
const roleKey = z.string().min(1, "Choose a role.").max(60)

export const accessSchema = z.object({
  userId: z.string().min(1),
  role: roleKey,
  active: z.boolean(),
  overrides: z.partialRecord(z.enum(moduleKeys), z.enum(accessLevels)),
  switches: z.record(z.string(), z.boolean()),
})

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

/** A role that may be given here: any but Super Admin. */
async function assignableRole(tx: TenantTx, key: string, field = "role") {
  if (key === "super_admin")
    throw fieldError(field, "The Super Admin role can't be given here.")
  const role = await tx.role.findFirst({
    where: { key },
    select: { id: true, key: true, label: true },
  })
  if (!role) throw fieldError(field, "This role no longer exists.")
  return { id: role.id, label: roleLabel(role) }
}

/**
 * An office role, built-in or the institute's own: not Super Admin, and not
 * one that comes with a trainer, student or parent record.
 */
export async function officeRole(tx: TenantTx, key: string, field = "role") {
  if (isRecordRole(key))
    throw fieldError(
      field,
      `Add ${recordRoles[key].toLowerCase()} from ${recordRoles[key]}, so their record is made too.`,
    )
  return assignableRole(tx, key, field)
}

/** The office roles a staff login may get, built-in ones first. */
export async function officeRoleChoices(
  ctx: Context,
): Promise<{ value: string; label: string }[]> {
  if (!(await canManageAccess(ctx))) return []
  const rows = await ctx.db.role.findMany({
    orderBy: { createdAt: "asc" },
    select: { key: true, label: true },
  })
  const order = (key: string) => {
    const i = roles.findIndex((r) => r.key === key)
    return i === -1 ? roles.length : i
  }
  return rows
    .filter((r) => r.key !== "super_admin" && !isRecordRole(r.key))
    .sort((a, b) => order(a.key) - order(b.key))
    .map((r) => ({ value: r.key, label: roleLabel(r) }))
}

export const newMemberSchema = z.object({
  name: z.string().trim().min(3, "Enter the full name").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  phone,
  role: roleKey,
})

/**
 * Adds an office login (e.g. an accountant) with a role. The person sets a
 * password from the invite link sent next.
 */
export function createMemberFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ userId: string; name: string }>> {
  return runAction(
    ctx,
    {
      input: newMemberSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, r) => ({
        action: "create",
        module: "users",
        recordType: "user",
        recordId: r.userId,
        summary: `Login added: ${r.name} (${input.role})`,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      await officeRole(tx, input.role)
      const user = await inviteLogin(tx, ctx.tenantId, {
        name: input.name,
        email: input.email,
        phone: input.phone,
        roleKey: input.role,
      })
      return { userId: user.id, name: input.name }
    },
    raw,
  )
}

export function saveMemberAccessFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return runAction(
    ctx,
    {
      input: accessSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, u) => ({
        action: "update",
        module: "users",
        recordType: "user",
        recordId: u.id,
        summary: `Access updated: ${u.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      if (input.userId === ctx.viewer?.membershipId)
        throw new ActionError(
          "You can't change your own access. Ask another admin.",
        )
      const user = await tx.user.findFirst({
        where: { id: input.userId },
        select: {
          id: true,
          name: true,
          status: true,
          authUserId: true,
          role: { select: { key: true } },
          trainer: { select: { id: true } },
          guardian: { select: { id: true } },
        },
      })
      if (!user || user.status === "NO_LOGIN")
        throw new ActionError("This login no longer exists.")
      if (user.role.key === "super_admin")
        throw new ActionError("The super admin's access can't be changed here.")
      const fixedRole = user.trainer
        ? "trainer"
        : user.guardian
          ? "parent"
          : user.role.key === "student"
            ? "student"
            : null
      if (fixedRole && input.role !== fixedRole) {
        const label = roles.find((r) => r.key === fixedRole)!.label
        throw new ActionError(
          `This login belongs to a ${fixedRole}; its role stays ${label}.`,
          { role: [`Stays ${label}`] },
        )
      }
      const role = fixedRole
        ? await assignableRole(tx, input.role)
        : await officeRole(tx, input.role)
      await tx.user.update({
        where: { id: user.id },
        data: {
          roleId: role.id,
          status: !input.active
            ? "DEACTIVATED"
            : user.authUserId
              ? "ACTIVE"
              : "INVITED",
        },
      })

      // Overrides replace the old ones; a level equal to the role's is not stored.
      const permissions = await tx.permission.findMany({
        select: { id: true, key: true },
      })
      const roleLevels = Object.fromEntries(
        (
          await tx.rolePermission.findMany({
            where: { roleId: role.id },
            select: { level: true, permission: { select: { key: true } } },
          })
        ).map((r) => [r.permission.key, r.level.toLowerCase()]),
      )
      await tx.userPermission.deleteMany({ where: { userId: user.id } })
      const rows = permissions.flatMap((p) => {
        const level = input.overrides[p.key as ModuleKey]
        if (!level || level === (roleLevels[p.key] ?? "none")) return []
        return [
          {
            tenantId: ctx.tenantId,
            userId: user.id,
            permissionId: p.id,
            level: level.toUpperCase() as "FULL" | "VIEW" | "OWN" | "NONE",
          },
        ]
      })
      if (rows.length) await tx.userPermission.createMany({ data: rows })

      if (input.role === "trainer") {
        const switches = Object.fromEntries(
          trainerPermissions.map((p) => [
            p.key,
            input.switches[p.key] ?? p.default,
          ]),
        )
        await tx.userSwitch.deleteMany({ where: { userId: user.id } })
        await tx.userSwitch.createMany({
          data: Object.entries(switches).map(([key, enabled]) => ({
            tenantId: ctx.tenantId,
            userId: user.id,
            key,
            enabled,
          })),
        })
      }
      return { id: user.id, name: user.name }
    },
    raw,
  )
}
