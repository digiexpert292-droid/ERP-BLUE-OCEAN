import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { portalAllows } from "@/lib/guard"
import type { Portal } from "@/lib/navigation"
import { actingRole, roles, type PlatformRole, type RoleKey } from "@/lib/rbac"
import { homeForRole } from "@/lib/session"
import { tenants } from "@/lib/institutes"
import { prisma } from "@/server/db/prisma"
import { getAuthSession } from "./session"

// Who is signed in, as the app sees them: a member of Blue Ocean with a role,
// or platform staff. Accounts with neither are treated as signed out.

/** The one institute this system runs for (Blue Ocean). */
export const INSTITUTE_ID = tenants[0]!.id

export type SignedIn = {
  authUserId: string
  name: string
  email: string
} & (
  | {
      kind: "institute"
      membershipId: string
      /** The built-in role they work as (a custom role's base). */
      role: RoleKey
      /** Their role's name, e.g. a custom "Librarian". */
      roleLabel: string
    }
  | { kind: "platform"; role: PlatformRole }
)

const platformRole = {
  PLATFORM_OWNER: "platform_owner",
  PLATFORM_SUPPORT: "platform_support",
  PLATFORM_BILLING: "platform_billing",
} as const satisfies Record<string, PlatformRole>

/** The signed-in person for an account id, or null if they have no access. */
export async function findSignedIn(
  authUserId: string,
): Promise<SignedIn | null> {
  // A suspended institute (platform console) lets nobody sign in.
  const open = await prisma.tenant.count({
    where: { id: INSTITUTE_ID, status: { not: "SUSPENDED" } },
  })
  const member = !open
    ? null
    : await prisma.user.findFirst({
        where: { authUserId, tenantId: INSTITUTE_ID, status: "ACTIVE" },
        select: {
          id: true,
          name: true,
          email: true,
          role: { select: { key: true, base: true, label: true } },
        },
      })
  const role = member && actingRole(member.role)
  if (member && role) {
    return {
      kind: "institute",
      authUserId,
      membershipId: member.id,
      name: member.name,
      email: member.email,
      role,
      roleLabel:
        roles.find((r) => r.key === member.role.key)?.label ??
        member.role.label,
    }
  }
  const staff = await prisma.platformStaff.findFirst({
    where: { authUserId, active: true },
    select: { role: true, account: { select: { name: true, email: true } } },
  })
  if (!staff) return null
  return {
    kind: "platform",
    authUserId,
    name: staff.account.name,
    email: staff.account.email,
    role: platformRole[staff.role],
  }
}

/** The signed-in person for this request (read once per request). */
export const getSignedIn = cache(async (): Promise<SignedIn | null> => {
  const session = await getAuthSession()
  return session ? findSignedIn(session.authUserId) : null
})

/** For portal layouts: signed out → sign-in; wrong portal → their own home. */
export async function requirePortal(portal: Portal): Promise<SignedIn> {
  const viewer = await getSignedIn()
  if (!viewer) redirect("/login")
  if (!portalAllows(viewer.role, portal)) redirect(homeForRole(viewer.role))
  return viewer
}
