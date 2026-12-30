"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteStaffFor } from "./staff"
import { sendInviteFor, type InviteSent } from "@/server/modules/access/invites"
import { createStaffFor, giveStaffLoginFor, updateStaffFor } from "./staff"

export async function createStaff(
  raw: unknown,
): Promise<ActionResult<{ id: string; inviteUserId: string | null }>> {
  return createStaffFor(await getContext(), raw)
}

export async function updateStaff(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateStaffFor(await getContext(), raw)
}

/** Gives a record-only staff member a login and sends the invite link. */
export async function giveStaffLogin(
  raw: unknown,
): Promise<ActionResult<InviteSent>> {
  const ctx = await getContext()
  const login = await giveStaffLoginFor(ctx, raw)
  if (!login.ok) return login
  return sendInviteFor(ctx, { userId: login.data.userId })
}

export async function deleteStaff(raw: unknown) {
  return deleteStaffFor(await getContext(), raw)
}
