"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteJobFor } from "./recruitment"
import { canDo } from "@/server/guards/guards"
import { FileRefused, uploadFile } from "@/server/storage/storage"
import { checkInFor, checkOutFor, correctAttendanceFor } from "./attendance"
import { deleteContractFor, saveContractFor } from "./contracts"
import {
  decideStaffDocumentFor,
  deleteStaffDocumentFor,
  uploadStaffDocumentFor,
} from "./home"
import {
  applyLeaveFor,
  cancelLeaveFor,
  decideLeaveFor,
  endLeaveFor,
  recordLeaveFor,
} from "./leave"
import { saveAppraisalFor } from "./reviews"
import { addApplicantFor, moveApplicantFor, saveJobFor } from "./recruitment"
import {
  approvePayrollFor,
  markPayrollPaidFor,
  preparePayrollFor,
  reopenPayrollFor,
} from "./payroll"

type Id = ActionResult<{ id: string }>

export async function saveContract(raw: unknown): Promise<Id> {
  return saveContractFor(await getContext(), raw)
}

export async function deleteContract(raw: unknown) {
  return deleteContractFor(await getContext(), raw)
}

export async function decideStaffDocument(raw: unknown): Promise<Id> {
  return decideStaffDocumentFor(await getContext(), raw)
}

export async function deleteStaffDocument(raw: unknown) {
  return deleteStaffDocumentFor(await getContext(), raw)
}

export async function recordLeave(
  raw: unknown,
): Promise<ActionResult<{ id: string; days: number }>> {
  return recordLeaveFor(await getContext(), raw)
}

export async function endLeave(raw: unknown): Promise<Id> {
  return endLeaveFor(await getContext(), raw)
}

export async function saveAppraisal(raw: unknown): Promise<Id> {
  return saveAppraisalFor(await getContext(), raw)
}

export async function saveJob(raw: unknown): Promise<Id> {
  return saveJobFor(await getContext(), raw)
}

export async function addApplicant(raw: unknown): Promise<Id> {
  return addApplicantFor(await getContext(), raw)
}

export async function moveApplicant(raw: unknown): Promise<Id> {
  return moveApplicantFor(await getContext(), raw)
}

/** Stores a signed contract or staff document; HR ("staff" full) only. */
export async function uploadHrFile(
  form: FormData,
): Promise<ActionResult<{ key: string; name: string }>> {
  const ctx = await getContext()
  const file = form.get("file")
  if (!(file instanceof File)) return { ok: false, error: "Choose a file." }
  if (!ctx.modules.has("hr") || !(await canDo(ctx, "staff", "full")))
    return { ok: false, error: "You don't have permission to do this." }
  try {
    const stored = await uploadFile(ctx, { area: "staff-document", file })
    return { ok: true, data: { key: stored.key, name: stored.name } }
  } catch (e) {
    if (e instanceof FileRefused) return { ok: false, error: e.message }
    throw e
  }
}

/** Uploads a file and files it for one person ("staff:<id>" or "trainer:<id>"). */
export async function uploadStaffDocument(form: FormData): Promise<Id> {
  const stored = await uploadHrFile(form)
  if (!stored.ok) return stored
  const [kind, id] = String(form.get("person") ?? "").split(":")
  return uploadStaffDocumentFor(await getContext(), {
    ...(kind === "trainer" ? { trainerId: id } : { staffId: id }),
    title: form.get("title"),
    fileKey: stored.data.key,
  })
}

export async function checkIn(): Promise<
  ActionResult<{ id: string; time: string; late: boolean }>
> {
  return checkInFor(await getContext())
}

export async function checkOut(): Promise<
  ActionResult<{ id: string; time: string }>
> {
  return checkOutFor(await getContext())
}

export async function correctAttendance(raw: unknown): Promise<Id> {
  return correctAttendanceFor(await getContext(), raw)
}

export async function applyLeave(
  raw: unknown,
): Promise<ActionResult<{ id: string; days: number }>> {
  return applyLeaveFor(await getContext(), raw)
}

export async function decideLeave(raw: unknown): Promise<Id> {
  return decideLeaveFor(await getContext(), raw)
}

export async function cancelLeave(raw: unknown): Promise<Id> {
  return cancelLeaveFor(await getContext(), raw)
}

export async function preparePayroll(
  raw: unknown,
): Promise<ActionResult<{ id: string; people: number }>> {
  return preparePayrollFor(await getContext(), raw)
}

export async function approvePayroll(raw: unknown): Promise<Id> {
  return approvePayrollFor(await getContext(), raw)
}

export async function reopenPayroll(raw: unknown): Promise<Id> {
  return reopenPayrollFor(await getContext(), raw)
}

export async function markPayrollPaid(
  raw: unknown,
): Promise<ActionResult<{ id: string; posted: boolean }>> {
  return markPayrollPaidFor(await getContext(), raw)
}

export async function deleteJob(raw: unknown) {
  return deleteJobFor(await getContext(), raw)
}
