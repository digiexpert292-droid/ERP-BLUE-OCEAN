/**
 * Idle sign-out timing. Activity is stamped in localStorage so every open tab
 * shares one clock: using the app in one tab keeps the others signed in, and
 * an old tab left in the background can no longer sign the user out.
 */

export const IDLE_STAMP_KEY = "bo:last-activity"

export type IdleState = "active" | "warning" | "expired"

/** Where the shared idle clock stands `now` ms after the last activity. */
export function idleState(
  lastActivity: number,
  now: number,
  idleMs: number,
  warningMs: number,
): IdleState {
  const idle = now - lastActivity
  if (idle >= idleMs + warningMs) return "expired"
  if (idle >= idleMs) return "warning"
  return "active"
}

/** Whole seconds left before sign-out while the warning shows. */
export function secondsLeft(
  lastActivity: number,
  now: number,
  idleMs: number,
  warningMs: number,
): number {
  const left = lastActivity + idleMs + warningMs - now
  return Math.max(0, Math.ceil(left / 1000))
}

/** Reads a stamp written by any tab; junk or missing values count as none. */
export function parseStamp(raw: string | null): number | null {
  const n = Number(raw)
  return raw && Number.isFinite(n) && n > 0 ? n : null
}
