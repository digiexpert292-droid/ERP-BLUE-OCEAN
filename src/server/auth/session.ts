import "server-only"
import { cache } from "react"
import { headers } from "next/headers"
import { connection } from "next/server"
import { auth } from "./better-auth"

export type AuthSession = { authUserId: string; email: string; name: string }

/** The signed-in account for this request, or null. Read once per request. */
export const getAuthSession = cache(async (): Promise<AuthSession | null> => {
  // Per-request only: Better Auth reads the clock, which can't be prerendered.
  await connection()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null
  const { id, email, name } = session.user
  return { authUserId: id, email, name }
})
