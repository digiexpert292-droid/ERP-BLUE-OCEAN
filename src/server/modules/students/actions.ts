"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { issueInvite } from "@/server/auth/invites"
import type { InviteSent } from "@/server/modules/access/invites"
import {
  addStudentNoteFor,
  giveStudentLoginFor,
  updateStudentFor,
} from "./profile"
import {
  importStudentsFor,
  previewStudentImport,
  type RowResult,
} from "./import"
import { createStudentFor } from "./students"

export async function createStudent(
  raw: unknown,
): Promise<ActionResult<{ id: string; studentNo: string }>> {
  return createStudentFor(await getContext(), raw)
}

export async function updateStudent(
  raw: unknown,
): Promise<ActionResult<{ id: string; studentNo: string }>> {
  return updateStudentFor(await getContext(), raw)
}

export async function addStudentNote(
  raw: unknown,
): Promise<
  ActionResult<{ id: string; author: string; date: string; text: string }>
> {
  return addStudentNoteFor(await getContext(), raw)
}

export async function checkStudentImport(raw: unknown): Promise<RowResult[]> {
  return previewStudentImport(await getContext(), raw)
}

export async function importStudents(
  raw: unknown,
): Promise<ActionResult<{ count: number; first: string; last: string }>> {
  return importStudentsFor(await getContext(), raw)
}

/** Gives the student a portal login if needed and makes a fresh invite link. */
export async function inviteStudent(
  raw: unknown,
): Promise<ActionResult<InviteSent>> {
  const login = await giveStudentLoginFor(await getContext(), raw)
  if (!login.ok) return login
  const sent = await issueInvite(login.data.userId)
  return { ok: true, data: { ...sent, name: login.data.name } }
}
