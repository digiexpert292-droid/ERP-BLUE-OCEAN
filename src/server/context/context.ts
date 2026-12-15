import "server-only"
import { cache } from "react"
import type { ModuleId } from "@/lib/modules"
import { actingRole, type RoleKey } from "@/lib/rbac"
import { getAuthSession } from "@/server/auth/session"
import { INSTITUTE_ID } from "@/server/auth/viewer"
import { forTenant, type TenantDb } from "@/server/db/tenant-scope"

// Everything a server action needs to know about the request: which
// institute, who is acting in it, which modules are switched on, and a
// database client limited to that institute.

/** A signed-in member of the institute. */
export type Viewer = {
  authUserId: string
  membershipId: string
  name: string
  /** The built-in role they work as (a custom role's base). */
  role: RoleKey
  /** Their actual role row, whose permissions apply. */
  roleId: string
}

export type Context = {
  tenantId: string
  /** The signed-in account, or null when signed out. */
  authUserId: string | null
  /** The account's membership in this institute, or null if it has none. */
  viewer: Viewer | null
  modules: ReadonlySet<ModuleId>
  db: TenantDb
}

export async function buildContext(input: {
  authUserId: string | null
}): Promise<Context> {
  const tenantId = INSTITUTE_ID
  const db = forTenant(tenantId)

  const [enabled, member] = await Promise.all([
    db.tenantModule.findMany({
      where: { enabled: true },
      select: { moduleId: true },
    }),
    input.authUserId
      ? db.user.findFirst({
          where: { authUserId: input.authUserId, status: "ACTIVE" },
          select: {
            id: true,
            name: true,
            role: { select: { id: true, key: true, base: true } },
          },
        })
      : null,
  ])

  const role = member && actingRole(member.role)
  const viewer: Viewer | null =
    member && role
      ? {
          authUserId: input.authUserId!,
          membershipId: member.id,
          name: member.name,
          role,
          roleId: member.role.id,
        }
      : null

  return {
    tenantId,
    authUserId: input.authUserId,
    viewer,
    modules: new Set(enabled.map((m) => m.moduleId as ModuleId)),
    db,
  }
}

/** The context for this request (built once per request). */
export const getContext = cache(async (): Promise<Context> => {
  const session = await getAuthSession()
  return buildContext({ authUserId: session?.authUserId ?? null })
})
