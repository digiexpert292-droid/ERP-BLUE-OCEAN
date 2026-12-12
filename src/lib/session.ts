import {
  isPlatformRole,
  portalForRole,
  type PlatformRole,
  type RoleKey,
} from "@/lib/rbac"

// Small helpers around sign-in. The session itself is Better Auth's signed,
// httpOnly cookie (see src/server/auth).

export type SessionRole = RoleKey | PlatformRole

export function homeForRole(role: SessionRole) {
  return isPlatformRole(role) ? "/platform" : `/${portalForRole(role)}`
}

/** Only same-site paths are allowed as a post-login redirect (prevents open redirects). */
export function safeNext(value: string | null | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : undefined
}

/** Reads a browser cookie (client only). */
export function readCookie(name: string) {
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(name + "="))
  return match ? decodeURIComponent(match.split("=")[1]!) : undefined
}

