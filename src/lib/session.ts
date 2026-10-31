import {
  isPlatformRole,
  portalForRole,
  type PlatformRole,
  type RoleKey,
} from "@/lib/rbac"

// Mock session for the frontend-first build: a plain cookie holding the user id and
// role, read by `proxy.ts` for route guarding. It is NOT secure — the backend phase
// replaces it with a signed, httpOnly session checked on every API request.

export const SESSION_COOKIE = "bo_session"
/** Set between password and 2-step code for staff sign-in. */
export const PENDING_2FA_COOKIE = "bo_2fa_pending"

export type SessionRole = RoleKey | PlatformRole
export type SessionData = { userId: string; role: SessionRole }

export function encodeSession(data: SessionData) {
  return `${data.userId}.${data.role}`
}

export function decodeSession(value: string | undefined): SessionData | null {
  if (!value) return null
  const [userId, role] = value.split(".")
  return userId && role ? { userId, role: role as SessionRole } : null
}

export function homeForRole(role: SessionRole) {
  return isPlatformRole(role) ? "/platform" : `/${portalForRole(role)}`
}

// ---- Browser-only helpers ----

function writeCookie(name: string, value: string, maxAgeSeconds: number) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; samesite=lax`
}

export function readCookie(name: string) {
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(name + "="))
  return match ? decodeURIComponent(match.split("=")[1]!) : undefined
}

export function startSession(data: SessionData, remember: boolean) {
  writeCookie(PENDING_2FA_COOKIE, "", 0)
  // "Remember me" keeps the session for 30 days, otherwise 12 hours.
  writeCookie(
    SESSION_COOKIE,
    encodeSession(data),
    remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12,
  )
}

export function startPending2fa(data: SessionData, remember: boolean) {
  writeCookie(
    PENDING_2FA_COOKIE,
    `${encodeSession(data)}.${remember ? 1 : 0}`,
    60 * 10,
  )
}

export function readPending2fa(): (SessionData & { remember: boolean }) | null {
  const raw = readCookie(PENDING_2FA_COOKIE)
  if (!raw) return null
  const [userId, role, remember] = raw.split(".")
  return userId && role
    ? { userId, role: role as SessionRole, remember: remember === "1" }
    : null
}

export function endSession() {
  writeCookie(SESSION_COOKIE, "", 0)
  writeCookie(PENDING_2FA_COOKIE, "", 0)
}

/** Only same-site paths are allowed as a post-login redirect (prevents open redirects). */
export function safeNext(value: string | null | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : undefined
}
