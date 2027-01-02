"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { saveAttendanceFor } from "./attendance"
import { addHolidayFor, deleteHolidayFor, updateHolidayFor } from "./holidays"
import {
  cancelSessionFor,
  rescheduleSessionFor,
  restoreSessionFor,
  saveJoinLinkFor,
  saveSessionNotesFor,
} from "./sessions"
import { createSlotFor, deleteSlotFor } from "./slots"

export async function createSlot(
  raw: unknown,
): Promise<ActionResult<{ id: string; sessions: number; label: string }>> {
  return createSlotFor(await getContext(), raw)
}

export async function deleteSlot(
  raw: unknown,
): Promise<ActionResult<{ removed: number; label: string }>> {
  return deleteSlotFor(await getContext(), raw)
}

export async function addHoliday(
  raw: unknown,
): Promise<ActionResult<{ id: string; cancelled: number }>> {
  return addHolidayFor(await getContext(), raw)
}

export async function updateHoliday(
  raw: unknown,
): Promise<ActionResult<{ id: string; cancelled: number }>> {
  return updateHolidayFor(await getContext(), raw)
}

export async function deleteHoliday(
  raw: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return deleteHolidayFor(await getContext(), raw)
}

export async function cancelSession(
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  return cancelSessionFor(await getContext(), raw)
}

export async function restoreSession(
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  return restoreSessionFor(await getContext(), raw)
}

export async function rescheduleSession(
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  return rescheduleSessionFor(await getContext(), raw)
}

export async function saveSessionNotes(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return saveSessionNotesFor(await getContext(), raw)
}

export async function saveJoinLink(
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string; classes: number }>> {
  return saveJoinLinkFor(await getContext(), raw)
}

export async function saveAttendance(
  raw: unknown,
): Promise<ActionResult<{ saved: number; absent: number; label: string }>> {
  return saveAttendanceFor(await getContext(), raw)
}
