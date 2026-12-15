"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { issueInvite } from "@/server/auth/invites"
import { getContext } from "@/server/context/context"
import { sendInviteFor, type InviteSent } from "./invites"
import { createMemberFor, saveMemberAccessFor } from "./members"
import {
  createRoleFor,
  deleteRoleFor,
  saveRoleMatrixFor,
  updateRoleFor,
} from "./roles"

/** Adds an office login with a role and makes its invite link. */
export async function createMember(
  raw: unknown,
): Promise<ActionResult<InviteSent>> {
  const login = await createMemberFor(await getContext(), raw)
  if (!login.ok) return login
  const sent = await issueInvite(login.data.userId)
  return { ok: true, data: { ...sent, name: login.data.name } }
}

export async function createRole(
  raw: unknown,
): Promise<ActionResult<{ key: string; label: string }>> {
  return createRoleFor(await getContext(), raw)
}

export async function updateRole(
  raw: unknown,
): Promise<ActionResult<{ key: string; label: string }>> {
  return updateRoleFor(await getContext(), raw)
}

export async function deleteRole(
  raw: unknown,
): Promise<ActionResult<{ key: string }>> {
  return deleteRoleFor(await getContext(), raw)
}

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
