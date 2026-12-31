import "server-only"
import { createHash, randomBytes } from "node:crypto"
import { hashPassword } from "better-auth/crypto"
import { newPasswordSchema } from "@/lib/validators/auth"
import { roles } from "@/lib/rbac"
import { prisma } from "@/server/db/prisma"
import { sendEmail } from "@/server/integrations/email"

// Invite links. When the institute adds a trainer, staff member, parent or
// student with a login, the login starts "Invited" with no account. An invite
// link (valid 7 days, one use) lets the person set a password: that creates
// their sign-in account and turns the login "Active".
//
// Only a hash of the token is stored (auth_verifications, identifier
// "invite:<login id>"); a new link replaces the old one.

const INVITE_DAYS = 7
const DAY_MS = 86_400_000

export const INVITE_INVALID =
  "This invite link is not valid any more. Ask the office for a new one."

const identifier = (userId: string) => `invite:${userId}`
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex")

/** The app's public address, for links in emails. */
export function appUrl(path: string): string {
  const base = (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(
    /\/$/,
    "",
  )
  return `${base}${path}`
}

export type InviteLink = {
  url: string
  /** The address the invite is for. */
  email: string
  emailed: boolean
  /** Why the email did not go: no email service here, or the service's reason. */
  problem: "off" | { reason: string } | null
}

/**
 * Makes a fresh invite link for an invited login (the old link stops
 * working) and emails it. Returns the link so the office can also share it.
 */
export async function issueInvite(userId: string): Promise<InviteLink> {
  const login = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      status: true,
      authUserId: true,
      tenantId: true,
    },
  })
  if (!login || login.status !== "INVITED" || login.authUserId)
    throw new Error("Only an invited login can get an invite link.")

  const token = randomBytes(32).toString("base64url")
  await prisma.$transaction([
    prisma.authVerification.deleteMany({
      where: { identifier: identifier(userId) },
    }),
    prisma.authVerification.create({
      data: {
        id: randomBytes(16).toString("hex"),
        identifier: identifier(userId),
        value: digest(token),
        expiresAt: new Date(Date.now() + INVITE_DAYS * DAY_MS),
      },
    }),
  ])

  const url = appUrl(`/set-password?token=${token}`)
  const tenant = await prisma.tenant.findUnique({
    where: { id: login.tenantId },
    select: { branding: true },
  })
  const institute =
    (tenant?.branding as { displayName?: string } | null)?.displayName ||
    "Blue Ocean"
  const sent = await sendEmail({
    to: login.email,
    subject: `Your ${institute} account`,
    text: [
      `Hello ${login.name},`,
      "",
      `You have been given an account at ${institute}. Open this link to set your password:`,
      url,
      "",
      `The link works once and expires in ${INVITE_DAYS} days.`,
    ].join("\n"),
  })
  if (process.env.NODE_ENV === "development")
    console.info(`[dev] invite link for ${login.email}: ${url}`)
  return {
    url,
    email: login.email,
    emailed: sent.status === "SENT",
    problem:
      sent.status === "SENT"
        ? null
        : sent.status === "LOGGED"
          ? "off"
          : { reason: sent.error ?? "unknown error" },
  }
}

/** The invite stored for this token, if it is still open. */
async function openInvite(token: string) {
  if (!token) return null
  const row = await prisma.authVerification.findFirst({
    where: { identifier: { startsWith: "invite:" }, value: digest(token) },
  })
  if (!row || row.expiresAt < new Date()) return null
  const userId = row.identifier.slice("invite:".length)
  const login = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      authUserId: true,
      tenantId: true,
      role: { select: { key: true } },
    },
  })
  if (!login || login.status !== "INVITED" || login.authUserId) return null
  return { verificationId: row.id, login }
}

export type InviteView = { name: string; email: string; role: string }

/** Who an invite link is for, or null when it is unknown, used or expired. */
export async function readInvite(token: string): Promise<InviteView | null> {
  const found = await openInvite(token)
  if (!found) return null
  const { login } = found
  return {
    name: login.name,
    email: login.email,
    role: roles.find((r) => r.key === login.role.key)?.label ?? "Member",
  }
}

export type AcceptResult =
  { ok: true; existingAccount: boolean } | { ok: false; error: string }

/**
 * Sets the password from an invite: creates the sign-in account and turns
 * the login active. If the email already has an account (for example at
 * another institute), the login is joined to it and its password is kept.
 */
export async function acceptInvite(raw: unknown): Promise<AcceptResult> {
  const input = (raw ?? {}) as { token?: unknown }
  const parsed = newPasswordSchema.safeParse(raw)
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]!.message }
  const found = await openInvite(
    typeof input.token === "string" ? input.token : "",
  )
  if (!found) return { ok: false, error: INVITE_INVALID }
  const { login, verificationId } = found

  const existing = await prisma.authUser.findFirst({
    where: { email: { equals: login.email, mode: "insensitive" } },
    select: { id: true, memberships: { select: { tenantId: true } } },
  })
  if (existing?.memberships.some((m) => m.tenantId === login.tenantId))
    return {
      ok: false,
      error: "This email already signs in here. Use Forgot password instead.",
    }
  const passwordHash = existing
    ? null
    : await hashPassword(parsed.data.password)

  try {
    await prisma.$transaction(async (tx) => {
      // The token is used up first so a second submit cannot run again.
      const used = await tx.authVerification.deleteMany({
        where: { id: verificationId },
      })
      if (!used.count) throw new Error(INVITE_INVALID)
      let accountId = existing?.id
      if (!accountId) {
        const account = await tx.authUser.create({
          data: {
            id: randomBytes(16).toString("hex"),
            name: login.name,
            email: login.email.toLowerCase(),
            emailVerified: true,
          },
        })
        await tx.authAccount.create({
          data: {
            id: randomBytes(16).toString("hex"),
            userId: account.id,
            accountId: account.id,
            providerId: "credential",
            password: passwordHash,
          },
        })
        accountId = account.id
      }
      await tx.user.update({
        where: { id: login.id },
        data: { authUserId: accountId, status: "ACTIVE" },
      })
    })
  } catch {
    return { ok: false, error: INVITE_INVALID }
  }
  return { ok: true, existingAccount: Boolean(existing) }
}
