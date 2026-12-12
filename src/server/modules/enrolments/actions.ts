"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { addEnrolmentInvoiceFor, enrolStudentFor } from "./enrolments"

export async function enrolStudent(raw: unknown): Promise<
  ActionResult<{
    id: string
    student: string
    batch: string
    invoice: string | null
  }>
> {
  return enrolStudentFor(await getContext(), raw)
}

export async function addEnrolmentInvoice(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; student: string }>> {
  return addEnrolmentInvoiceFor(await getContext(), raw)
}
