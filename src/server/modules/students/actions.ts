"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteStudentFor } from "./students"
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

/** Adds a student; a parent given portal access also gets an invite link. */
export async function createStudent(raw: unknown): Promise<
  ActionResult<{
    id: string
    studentNo: string
    parentInvite: InviteSent | null
  }>
> {
  const result = await createStudentFor(await getContext(), raw)
  if (!result.ok) return result
  const { parentLogin, ...student } = result.data
  const parentInvite = parentLogin && {
    ...(await issueInvite(parentLogin.userId)),
    name: parentLogin.name,
  }
  return { ok: true, data: { ...student, parentInvite } }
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

export async function deleteStudent(raw: unknown) {
  return deleteStudentFor(await getContext(), raw)
}
