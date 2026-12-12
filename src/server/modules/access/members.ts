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
  type RoleKey,
  type TrainerPermissionKey,
} from "@/lib/rbac"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { hasLogin } from "@/server/people/logins"

// Settings › User access: every login in the institute, its role, whether it
// may sign in, per-module overrides of the role, and a trainer's switches.
// Permission row: "users" (Users & roles).
//
// Safety rules: nobody changes their own access (no self-promotion, no
// locking yourself out); super admin is neither given nor edited here; a
// trainer's or parent's login keeps its role, because it belongs to that
// trainer or parent record.

export type MemberStatus = "Active" | "Invited" | "Deactivated"

export type MemberRow = {
  id: string
  name: string
  email: string
  phone: string
  role: RoleKey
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
  /** False for super admin and for the viewer's own login. */
  editable: boolean
  overrideCount: number
}

const statusLabel = {
  ACTIVE: "Active",
  INVITED: "Invited",
  DEACTIVATED: "Deactivated",
} as const
const roleLabel = (key: string) =>
  roles.find((r) => r.key === key)?.label ?? key

export async function listMembers(ctx: Context): Promise<MemberRow[]> {
  await requirePermission(ctx, "users", "view")
  const rows = await ctx.db.user.findMany({
    // Record-only staff (a guard, a peon) have no login to manage.
    where: { status: { not: "NO_LOGIN" } },
    orderBy: { name: "asc" },
    include: {
      role: { select: { key: true } },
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
      role: u.role.key as RoleKey,
      roleLabel: roleLabel(u.role.key),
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
        u.role.key !== "super_admin" && u.id !== ctx.viewer?.membershipId,
      overrideCount:
        Object.keys(overrides).length +
        (u.role.key === "trainer" ? changedSwitches : 0),
    }
  })
}

const moduleKeys = modules.map((m) => m.key) as [ModuleKey, ...ModuleKey[]]
const assignableRoles = roles
  .map((r) => r.key)
  .filter((k) => k !== "super_admin") as [RoleKey, ...RoleKey[]]

export const accessSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(assignableRoles, "Choose a role."),
  active: z.boolean(),
  overrides: z.partialRecord(z.enum(moduleKeys), z.enum(accessLevels)),
  switches: z.record(z.string(), z.boolean()),
})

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
          : null
      if (fixedRole && input.role !== fixedRole)
        throw new ActionError(
          `This login belongs to a ${fixedRole}; its role stays ${roleLabel(fixedRole)}.`,
          { role: [`Stays ${roleLabel(fixedRole)}`] },
        )

      const role = await tx.role.findFirstOrThrow({
        where: { key: input.role },
        select: { id: true },
      })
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
