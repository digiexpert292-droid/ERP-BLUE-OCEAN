"use server"

import { headers } from "next/headers"
import { homeForRole } from "@/lib/session"
import { prisma } from "@/server/db/prisma"
import { auth } from "./better-auth"
import { lastDevOtp } from "./dev-otp"
import { acceptInvite, type AcceptResult } from "./invites"
import { lastDevResetLink } from "./reset-email"
import { findSignedIn } from "./viewer"

const NO_ACCESS = "You don't have access to this institute."

/**
 * Runs right after Better Auth accepts the password (and 2FA code): the account
 * must belong to Blue Ocean or the platform team. Otherwise the new session is
 * ended so nothing is left signed in.
 */
export async function completeSignIn(): Promise<
  { ok: true; home: string } | { ok: false; error: string }
> {
  const requestHeaders = await headers()
  const session = await auth.api.getSession({ headers: requestHeaders })
  if (!session) return { ok: false, error: "Please sign in." }
  const viewer = await findSignedIn(session.user.id)
  if (!viewer) {
    await auth.api.signOut({ headers: requestHeaders })
    return { ok: false, error: NO_ACCESS }
  }
  // Shown as "Last sign-in" on User access. Platform staff are read from their
  // sessions instead, so only an institute membership is stamped here.
  if (viewer.kind === "institute") {
    await prisma.user.update({
      where: { id: viewer.membershipId },
      data: { lastLoginAt: new Date() },
    })
  }
  return { ok: true, home: homeForRole(viewer.role) }
}

/** The last 2FA code sent to this email; development only (no email yet). */
export async function devOtpFor(email: string): Promise<string | null> {
  if (process.env.NODE_ENV !== "development") return null
  return lastDevOtp(email)
}

/** Sets the password from an invite link (see invites.ts). */
export async function acceptInviteLink(raw: unknown): Promise<AcceptResult> {
  return acceptInvite(raw)
}

/** The last password reset link sent to this email; development only. */
export async function devResetLinkFor(email: string): Promise<string | null> {
  if (process.env.NODE_ENV !== "development") return null
  return lastDevResetLink(email)
}
