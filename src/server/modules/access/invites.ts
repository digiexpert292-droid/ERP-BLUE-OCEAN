import "server-only"
import { z } from "zod"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import { issueInvite, type InviteLink } from "@/server/auth/invites"
import type { Context } from "@/server/context/context"
import { requireAccessManager } from "@/server/guards/guards"

// Settings › User access › Send invite: a new invite link for a login that
// has not set its password yet. The link is emailed and also returned, so
// the office can share it another way (e.g. WhatsApp) if the email fails.

export type InviteSent = InviteLink & { name: string }

export const inviteSchema = z.object({ userId: z.string().min(1).max(40) })

export function sendInviteFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<InviteSent>> {
  return runAction(
    ctx,
    {
      input: inviteSchema,
      module: "core",
      permission: { module: "users", level: "full" },
      audit: (input, sent) => ({
        action: "update",
        module: "users",
        recordType: "user",
        recordId: input.userId,
        summary: `Invite link sent: ${sent.name}`,
      }),
    },
    async ({ tx }, { userId }) => {
      await requireAccessManager(ctx)
      const login = await tx.user.findFirst({
        where: { id: userId },
        select: { name: true, status: true, authUserId: true },
      })
      if (!login) throw new ActionError("This login no longer exists.")
      if (login.status !== "INVITED" || login.authUserId)
        throw new ActionError(
          login.status === "NO_LOGIN"
            ? "This person is on HR and payroll only, without a login."
            : login.status === "DEACTIVATED"
              ? "This login is switched off. Turn it on first."
              : "This person already has a password. They can use Forgot password.",
        )
      return { ...(await issueInvite(userId)), name: login.name }
    },
    raw,
  )
}
