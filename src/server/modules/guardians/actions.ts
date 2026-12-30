"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { issueInvite } from "@/server/auth/invites"
import { getContext } from "@/server/context/context"
import { deleteGuardianFor } from "./guardians"
import type { InviteSent } from "@/server/modules/access/invites"
import {
  createGuardianFor,
  linkGuardianFor,
  setParentPortalFor,
  unlinkGuardianFor,
  updateGuardianFor,
} from "./guardians"

type Link = { guardianId: string; studentId: string }

export async function createGuardian(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createGuardianFor(await getContext(), raw)
}

export async function linkGuardian(raw: unknown): Promise<ActionResult<Link>> {
  return linkGuardianFor(await getContext(), raw)
}

export async function unlinkGuardian(
  raw: unknown,
): Promise<ActionResult<Link>> {
  return unlinkGuardianFor(await getContext(), raw)
}

/**
 * Turns the parent login on or off. A parent who has no password yet gets a
 * fresh invite link, returned so the office can share it.
 */
export async function setParentPortal(
  raw: unknown,
): Promise<ActionResult<{ invite: InviteSent | null }>> {
  const result = await setParentPortalFor(await getContext(), raw)
  if (!result.ok) return result
  const login = result.data.toInvite
  const invite = login && {
    ...(await issueInvite(login.userId)),
    name: login.name,
  }
  return { ok: true, data: { invite } }
}

export async function updateGuardian(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateGuardianFor(await getContext(), raw)
}

export async function deleteGuardian(raw: unknown) {
  return deleteGuardianFor(await getContext(), raw)
}
