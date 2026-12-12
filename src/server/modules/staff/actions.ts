"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { createStaffFor, updateStaffFor } from "./staff"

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
