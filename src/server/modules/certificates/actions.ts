"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteTemplateFor } from "./templates"
import { issueCertificatesFor, type IssueOutcome } from "./issue"
import { cancelCertificateFor, reissueCertificateFor } from "./register"
import { saveTemplateFor } from "./templates"

export async function saveTemplate(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveTemplateFor(await getContext(), raw)
}

export async function issueCertificates(
  raw: unknown,
): Promise<ActionResult<IssueOutcome>> {
  return issueCertificatesFor(await getContext(), raw)
}

export async function cancelCertificate(
  raw: unknown,
): Promise<ActionResult<{ number: string }>> {
  return cancelCertificateFor(await getContext(), raw)
}

export async function reissueCertificate(
  raw: unknown,
): Promise<ActionResult<{ number: string }>> {
  return reissueCertificateFor(await getContext(), raw)
}

export async function deleteTemplate(raw: unknown) {
  return deleteTemplateFor(await getContext(), raw)
}
