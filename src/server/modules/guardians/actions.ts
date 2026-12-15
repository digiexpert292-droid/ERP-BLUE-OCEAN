"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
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

export async function setParentPortal(
  raw: unknown,
): Promise<ActionResult<{ guardianId: string; on: boolean }>> {
  return setParentPortalFor(await getContext(), raw)
}

export async function updateGuardian(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateGuardianFor(await getContext(), raw)
}
