"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { sendInviteFor, type InviteSent } from "./invites"
import { saveMemberAccessFor } from "./members"
import { saveRoleMatrixFor } from "./roles"

export async function saveMemberAccess(
  raw: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return saveMemberAccessFor(await getContext(), raw)
}

export async function saveRoleMatrix(
  raw: unknown,
): Promise<ActionResult<{ saved: number }>> {
  return saveRoleMatrixFor(await getContext(), raw)
}

export async function sendInvite(
  raw: unknown,
): Promise<ActionResult<InviteSent>> {
  return sendInviteFor(await getContext(), raw)
}
