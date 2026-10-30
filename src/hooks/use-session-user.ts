"use client"

import { useSyncExternalStore } from "react"
import { users, type MockUser } from "@/lib/mock/users"
import { SESSION_COOKIE, decodeSession, readCookie } from "@/lib/session"

const noopSubscribe = () => () => {}

/** The signed-in mock user, or null before hydration / when signed out. */
export function useSessionUser(): MockUser | null {
  const raw = useSyncExternalStore(
    noopSubscribe,
    () => readCookie(SESSION_COOKIE) ?? "",
    () => "",
  )
  const session = decodeSession(raw)
  return session ? (users.find((u) => u.id === session.userId) ?? null) : null
}
