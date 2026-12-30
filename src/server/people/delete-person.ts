import "server-only"
import { ActionError } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { findHistory } from "./history"

type Person = { id: string; name: string; userId: string | null }

/**
 * Deletes a person added by mistake, with their unused login, so the same
 * email and phone can be used again. Refuses anyone with history.
 */
export async function deletePerson(
  ctx: Context & { tx: TenantTx },
  person: Person,
  opts: {
    /** What to do when they can't be deleted. */
    instead: string
    remove: () => Promise<unknown>
  },
) {
  const { tx } = ctx
  const { id, userId, name } = person
  if (userId) await assertLoginDeletable(ctx, userId)
  const has = await findHistory(tx, { id, userId })
  if (has)
    throw new ActionError(
      `${name} has ${has} on record, so they can't be deleted. ${opts.instead}`,
    )
  await opts.remove()
  await tx.customFieldValue.deleteMany({ where: { recordId: id } })
  await tx.leaderboardOptOut.deleteMany({ where: { studentId: id } })
  if (userId) await deleteLogin(tx, userId)
}

async function assertLoginDeletable(
  ctx: Context & { tx: TenantTx },
  userId: string,
) {
  if (userId === ctx.viewer?.membershipId)
    throw new ActionError("You can't delete yourself. Ask another admin.")
  const user = await ctx.tx.user.findFirst({
    where: { id: userId },
    select: {
      role: { select: { key: true } },
      student: { select: { id: true } },
      trainer: { select: { id: true } },
      staff: { select: { id: true } },
      guardian: { select: { id: true } },
    },
  })
  if (user?.role.key === "super_admin")
    throw new ActionError("The super admin can't be deleted.")
  const records = [user?.student, user?.trainer, user?.staff, user?.guardian]
  if (records.filter(Boolean).length > 1)
    throw new ActionError(
      "Their login is used by another record too, so they can't be deleted.",
    )
}

/** Removes a login nobody has worked with, and its sign-in account if that is left unused. */
async function deleteLogin(tx: TenantTx, userId: string) {
  // These tables hold the id without a database link, so nothing cascades.
  await tx.userCampus.deleteMany({ where: { userId } })
  await tx.onboardingTask.deleteMany({ where: { userId } })
  await tx.reportingLine.deleteMany({ where: { userId } })
  await tx.authVerification.deleteMany({
    where: { identifier: `invite:${userId}` },
  })
  const { authUserId } = await tx.user.delete({
    where: { id: userId },
    select: { authUserId: true },
  })
  // The account may also sign in elsewhere (another institute, the platform).
  if (authUserId)
    await tx.authUser.deleteMany({
      where: {
        id: authUserId,
        memberships: { none: {} },
        platformStaff: { is: null },
      },
    })
}
