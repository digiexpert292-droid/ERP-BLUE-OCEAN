import { isPlatformRole, portalForRole, type RoleKey } from "@/lib/rbac"

// Who may open which portal. Used by proxy.ts before the institute rewrite; the API
// checks again once it exists.

export type GuardResult = {
  redirect: "/login" | "/forbidden" | "/platform"
} | null

export function guardRedirect(
  portal: string,
  role: string | null,
): GuardResult {
  if (!role) return { redirect: "/login" }
  if (isPlatformRole(role))
    return portal === "platform" ? null : { redirect: "/platform" }
  if (portal === "platform") return { redirect: "/forbidden" }
  return portal === portalForRole(role as RoleKey)
    ? null
    : { redirect: "/forbidden" }
}
