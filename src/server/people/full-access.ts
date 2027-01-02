import "server-only"
import type { ModuleKey } from "@/lib/rbac"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"

/** Active users with full access to a permission row, to tell them about work. */
export async function usersWithFull(
  db: TenantDb | TenantTx,
  key: ModuleKey,
): Promise<string[]> {
  const full = { level: "FULL" as const, permission: { key } }
  const users = await db.user.findMany({
    where: {
      status: "ACTIVE",
      OR: [
        { permissions: { some: full } },
        {
          role: { permissions: { some: full } },
          // A personal setting replaces the role's.
          permissions: { none: { permission: { key } } },
        },
      ],
    },
    select: { id: true },
  })
  return users.map((u) => u.id)
}
