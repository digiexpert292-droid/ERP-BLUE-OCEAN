import "server-only"
import { z } from "zod"
import {
  accessLevels,
  modules,
  roles,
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
import { requirePermission } from "@/server/guards/guards"

// Roles & permissions: each role's default access per module, read from and
// saved to role_permissions. Super Admin always keeps full access. One person
// can still be adjusted under User access. Permission row: "users".

export type RoleMatrix = Record<RoleKey, Record<ModuleKey, AccessLevel>>

export type RolesView = {
  matrix: RoleMatrix
  /** Active logins per role. */
  counts: Record<RoleKey, number>
}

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
const editableRoles = roles
  .map((r) => r.key)
  .filter((k) => k !== "super_admin") as [RoleKey, ...RoleKey[]]

export async function rolesView(ctx: Context): Promise<RolesView> {
  await requirePermission(ctx, "users", "view")
  const [rows, users] = await Promise.all([
    ctx.db.role.findMany({
      select: {
        id: true,
        key: true,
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
  const keyOf = new Map(rows.map((r) => [r.id, r.key]))
  const matrix = Object.fromEntries(
    roles.map((r) => {
      const found = rows.find((x) => x.key === r.key)
      const levels = Object.fromEntries(
        modules.map((m) => {
          const p = found?.permissions.find((x) => x.permission.key === m.key)
          return [m.key, p ? toLevel[p.level] : "none"]
        }),
      )
      return [r.key, levels]
    }),
  ) as RoleMatrix
  const counts = Object.fromEntries(roles.map((r) => [r.key, 0])) as Record<
    RoleKey,
    number
  >
  for (const u of users) {
    const key = keyOf.get(u.roleId) as RoleKey | undefined
    if (key && key in counts) counts[key] = u._count._all
  }
  return { matrix, counts }
}

export const roleMatrixSchema = z.object({
  changes: z
    .array(
      z.object({
        role: z.enum(editableRoles),
        module: z.enum(moduleKeys),
        level: z.enum(accessLevels),
      }),
    )
    .min(1, "Nothing to save.")
    .max(500),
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
