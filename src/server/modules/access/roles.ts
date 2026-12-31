import "server-only"
import { z } from "zod"
import {
  accessLevels,
  actingRole,
  customRoleBases,
  modules,
  portalForRole,
  roles as builtInRoles,
  type AccessLevel,
  type ModuleKey,
  type RoleKey,
} from "@/lib/rbac"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requireAccessManager, requirePermission } from "@/server/guards/guards"

// Roles & permissions: the built-in roles plus the institute's own (custom)
// roles, each with a default access level per module (role_permissions).
// A custom role starts as a copy of a built-in staff role (its base) and
// works in that role's portal; its permissions are its own. Super Admin
// always keeps full access. One person can still be adjusted under User
// access. Permission row: "users"; only an admin may change anything here.

export type RoleCard = {
  id: string
  key: string
  label: string
  description: string
  custom: boolean
  /** The built-in role it works as (itself for a built-in role). */
  base: RoleKey
  baseLabel: string
  portal: ReturnType<typeof portalForRole>
  /** Active logins with this role. */
  users: number
  levels: Record<ModuleKey, AccessLevel>
}

export type RolesView = { roles: RoleCard[] }

const toLevel = {
  FULL: "full",
  VIEW: "view",
  OWN: "own",
  NONE: "none",
} as const satisfies Record<string, AccessLevel>
const fromLevel = {
  full: "FULL",
  view: "VIEW",
  own: "OWN",
  none: "NONE",
} as const

const moduleKeys = modules.map((m) => m.key) as [ModuleKey, ...ModuleKey[]]
const builtInLabel = (key: string) =>
  builtInRoles.find((r) => r.key === key)?.label ?? key

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

export async function rolesView(ctx: Context): Promise<RolesView> {
  await requirePermission(ctx, "users", "view")
  const [rows, users] = await Promise.all([
    ctx.db.role.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        key: true,
        label: true,
        description: true,
        isSystem: true,
        base: true,
        permissions: {
          select: { level: true, permission: { select: { key: true } } },
        },
      },
    }),
    ctx.db.user.groupBy({
      by: ["roleId"],
      where: { status: { notIn: ["DEACTIVATED", "NO_LOGIN"] } },
      _count: { _all: true },
    }),
  ])
  const counts = new Map(users.map((u) => [u.roleId, u._count._all]))
  const order = (key: string) => {
    const i = builtInRoles.findIndex((r) => r.key === key)
    return i === -1 ? builtInRoles.length : i
  }

  const cards = rows.flatMap((row): RoleCard[] => {
    const base = actingRole(row)
    if (!base) return []
    const builtIn = builtInRoles.find((r) => r.key === row.key)
    const levels = Object.fromEntries(
      modules.map((m) => {
        const p = row.permissions.find((x) => x.permission.key === m.key)
        return [m.key, p ? toLevel[p.level] : "none"]
      }),
    ) as Record<ModuleKey, AccessLevel>
    return [
      {
        id: row.id,
        key: row.key,
        label: builtIn?.label ?? row.label,
        description: builtIn?.description ?? row.description ?? "",
        custom: !builtIn,
        base,
        baseLabel: builtInLabel(base),
        portal: portalForRole(base),
        users: counts.get(row.id) ?? 0,
        levels,
      },
    ]
  })
  // Built-in roles in their usual order, then the institute's own.
  cards.sort((a, b) => order(a.key) - order(b.key))
  return { roles: cards }
}

// ---------- Permission matrix ----------

export const roleMatrixSchema = z.object({
  changes: z
    .array(
      z.object({
        role: z.string().min(1).max(60),
        module: z.enum(moduleKeys),
        level: z.enum(accessLevels),
      }),
    )
    .min(1, "Nothing to save.")
    .max(1000),
})

/** Saves changed cells of the role matrix. */
export function saveRoleMatrixFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ saved: number }>> {
  return runAction(
    ctx,
    {
      input: roleMatrixSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "users",
        recordType: "role_permissions",
        recordId: ctx.tenantId,
        summary: `Role permissions updated (${r.saved} ${r.saved === 1 ? "change" : "changes"})`,
        changes: input.changes,
      }),
    },
    async ({ tx }, { changes }) => {
      await requireAccessManager(ctx)
      if (changes.some((c) => c.role === "super_admin"))
        throw new ActionError("The Super Admin role always has full access.")
      const [roleRows, permissionRows] = await Promise.all([
        tx.role.findMany({ select: { id: true, key: true } }),
        tx.permission.findMany({ select: { id: true, key: true } }),
      ])
      const roleId = new Map(roleRows.map((r) => [r.key, r.id]))
      const permissionId = new Map(permissionRows.map((p) => [p.key, p.id]))
      for (const c of changes) {
        const rId = roleId.get(c.role)
        const pId = permissionId.get(c.module)
        if (!rId || !pId)
          throw new ActionError("This role or module is unknown.")
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: rId, permissionId: pId } },
          create: {
            roleId: rId,
            permissionId: pId,
            tenantId: ctx.tenantId,
            level: fromLevel[c.level],
          },
          update: { level: fromLevel[c.level] },
        })
      }
      return { saved: changes.length }
    },
    raw,
  )
}

// ---------- Custom roles ----------

const roleDetails = {
  name: z
    .string()
    .trim()
    .min(3, "Enter the role name (at least 3 letters).")
    .max(60, "Keep the name under 60 letters."),
  description: z.string().trim().max(200, "Keep it under 200 letters."),
}

/** Access per module; modules left out keep the level they have. */
const roleLevels = z.partialRecord(z.enum(moduleKeys), z.enum(accessLevels))

export const createRoleSchema = z.object({
  ...roleDetails,
  levels: roleLevels.default({}),
  base: z.enum(customRoleBases, "Choose which role it starts from."),
})

export const updateRoleSchema = z.object({
  key: z.string().min(1).max(60),
  ...roleDetails,
  levels: roleLevels.default({}),
})

export const deleteRoleSchema = z.object({ key: z.string().min(1).max(60) })

/** Refuses a name another role already has (built-in labels included). */
async function assertRoleNameFree(
  tx: TenantTx,
  name: string,
  exceptKey?: string,
) {
  const lower = name.toLowerCase()
  const taken =
    builtInRoles.some((r) => r.label.toLowerCase() === lower) ||
    !!(await tx.role.findFirst({
      where: {
        ...(exceptKey ? { key: { not: exceptKey } } : {}),
        label: { equals: name, mode: "insensitive" },
      },
      select: { id: true },
    }))
  if (taken) throw fieldError("name", "A role with this name already exists.")
}

/** A stable key for a new custom role, e.g. "custom_librarian". */
async function newRoleKey(tx: TenantTx, name: string) {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "role"
  const used = new Set(
    (
      await tx.role.findMany({
        where: { key: { startsWith: `custom_${slug}` } },
        select: { key: true },
      })
    ).map((r) => r.key),
  )
  let key = `custom_${slug}`
  for (let n = 2; used.has(key); n++) key = `custom_${slug}_${n}`
  return key
}

/** A custom role (built-in roles are refused). */
async function customRole(tx: TenantTx, key: string) {
  const role = await tx.role.findFirst({
    where: { key },
    select: { id: true, label: true, isSystem: true },
  })
  if (!role) throw new ActionError("This role no longer exists.")
  if (role.isSystem)
    throw new ActionError("Built-in roles can't be renamed or deleted.")
  return role
}

/** Writes the given module levels of a role; the others stay as they are. */
async function setRoleLevels(
  tx: TenantTx,
  tenantId: string,
  roleId: string,
  levels: Partial<Record<ModuleKey, AccessLevel>>,
) {
  const permissions = await tx.permission.findMany({
    where: { key: { in: Object.keys(levels) } },
    select: { id: true, key: true },
  })
  for (const p of permissions) {
    const level = fromLevel[levels[p.key as ModuleKey]!]
    await tx.rolePermission.upsert({
      where: { roleId_permissionId: { roleId, permissionId: p.id } },
      create: { tenantId, roleId, permissionId: p.id, level },
      update: { level },
    })
  }
}

/** Adds a role with its base role's permissions, changed by the levels given. */
export function createRoleFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ key: string; label: string }>> {
  return runAction(
    ctx,
    {
      input: createRoleSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, r) => ({
        action: "create",
        module: "users",
        recordType: "role",
        recordId: r.key,
        summary: `Role added: ${r.label} (based on ${builtInLabel(input.base)})`,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      await assertRoleNameFree(tx, input.name)
      const base = await tx.role.findFirstOrThrow({
        where: { key: input.base },
        select: {
          permissions: { select: { permissionId: true, level: true } },
        },
      })
      const role = await tx.role.create({
        data: {
          tenantId: ctx.tenantId,
          key: await newRoleKey(tx, input.name),
          label: input.name,
          description: input.description || null,
          isSystem: false,
          base: input.base,
        },
        select: { id: true, key: true, label: true },
      })
      if (base.permissions.length)
        await tx.rolePermission.createMany({
          data: base.permissions.map((p) => ({
            tenantId: ctx.tenantId,
            roleId: role.id,
            permissionId: p.permissionId,
            level: p.level,
          })),
        })
      await setRoleLevels(tx, ctx.tenantId, role.id, input.levels)
      return { key: role.key, label: role.label }
    },
    raw,
  )
}

/** Changes a custom role's name, description and access. */
export function updateRoleFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ key: string; label: string }>> {
  return runAction(
    ctx,
    {
      input: updateRoleSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "users",
        recordType: "role",
        recordId: r.key,
        summary: `Role updated: ${r.label}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      await requireAccessManager(ctx)
      const role = await customRole(tx, input.key)
      await assertRoleNameFree(tx, input.name, input.key)
      await tx.role.update({
        where: { id: role.id },
        data: { label: input.name, description: input.description || null },
      })
      await setRoleLevels(tx, ctx.tenantId, role.id, input.levels)
      return { key: input.key, label: input.name }
    },
    raw,
  )
}

/** Deletes a custom role nobody has any more. */
export function deleteRoleFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ key: string }>> {
  return runAction(
    ctx,
    {
      input: deleteRoleSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input) => ({
        action: "delete",
        module: "users",
        recordType: "role",
        recordId: input.key,
        summary: `Role deleted: ${input.key}`,
      }),
    },
    async ({ tx }, { key }) => {
      await requireAccessManager(ctx)
      const role = await customRole(tx, key)
      const people = await tx.user.count({ where: { roleId: role.id } })
      if (people)
        throw new ActionError(
          `${people} ${people === 1 ? "person has" : "people have"} this role. Give them another role under User access first.`,
        )
      await tx.role.delete({ where: { id: role.id } })
      return { key }
    },
    raw,
  )
}
