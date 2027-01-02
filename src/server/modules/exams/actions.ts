"use server"

import type { ResultStatus } from "@/lib/exam-rules"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { cancelExamFor, saveExamFor } from "./exams"
import {
  deleteExternalFor,
  saveExternalFor,
  setExternalStatusFor,
} from "./external"
import { saveGradeRulesFor } from "./grades"
import { saveExamMarksFor } from "./marks"
import {
  approveResultsFor,
  publishResultsFor,
  returnResultsFor,
  sendResultsFor,
} from "./results"

export async function saveGradeRules(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  return saveGradeRulesFor(await getContext(), raw)
}

export async function saveExam(raw: unknown): Promise<
  ActionResult<{
    id: string
    created: boolean
    title: string
    change: string | null
  }>
> {
  return saveExamFor(await getContext(), raw)
}

export async function cancelExam(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return cancelExamFor(await getContext(), raw)
}

export async function saveExamMarks(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return saveExamMarksFor(await getContext(), raw)
}

export async function sendResults(
  raw: unknown,
): Promise<ActionResult<{ id: string; title: string; status: ResultStatus }>> {
  return sendResultsFor(await getContext(), raw)
}

export async function approveResults(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return approveResultsFor(await getContext(), raw)
}

export async function returnResults(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return returnResultsFor(await getContext(), raw)
}

export async function publishResults(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return publishResultsFor(await getContext(), raw)
}

export async function saveExternal(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveExternalFor(await getContext(), raw)
}

export async function deleteExternal(raw: unknown) {
  return deleteExternalFor(await getContext(), raw)
}

export async function setExternalStatus(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return setExternalStatusFor(await getContext(), raw)
}
