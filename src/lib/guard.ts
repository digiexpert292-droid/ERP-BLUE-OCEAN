import type { Portal } from "@/lib/navigation"
import { isPlatformRole, portalForRole, type RoleKey } from "@/lib/rbac"
import type { SessionRole } from "@/lib/session"

// Who may open which portal.
// - proxy.ts (optimistic): portals need a session cookie.
// - requirePortal (server, real check): each role stays in its own portal.

export type GuardResult = { redirect: "/login" } | null

export function guardRedirect(hasSession: boolean): GuardResult {
  return hasSession ? null : { redirect: "/login" }
}

/** Platform staff use the console; institute roles use their own portal. */
export function portalAllows(role: SessionRole, portal: Portal) {
  if (isPlatformRole(role)) return portal === "platform"
  return portal === portalForRole(role as RoleKey)
}
