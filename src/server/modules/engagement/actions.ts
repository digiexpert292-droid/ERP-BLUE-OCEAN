"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteSurveyFor } from "./surveys"
import {
  acceptAnswerFor,
  replyFor,
  setHiddenFor,
  startThreadFor,
} from "./discussions"
import {
  deleteFolderFor,
  deleteMediaFor,
  saveFolderFor,
  uploadMediaFor,
} from "./media"
import {
  answerSurveyFor,
  closeSurveyFor,
  sendSurveyFor,
  updateSurveyFor,
} from "./surveys"
import { saveLessonPlanFor, saveSyllabusFor } from "./syllabus"

type Id = ActionResult<{ id: string }>

export async function startThread(raw: unknown): Promise<Id> {
  return startThreadFor(await getContext(), raw)
}

export async function reply(raw: unknown): Promise<Id> {
  return replyFor(await getContext(), raw)
}

export async function acceptAnswer(raw: unknown): Promise<Id> {
  return acceptAnswerFor(await getContext(), raw)
}

export async function setHidden(raw: unknown): Promise<Id> {
  return setHiddenFor(await getContext(), raw)
}

export async function saveFolder(raw: unknown): Promise<Id> {
  return saveFolderFor(await getContext(), raw)
}

export async function deleteFolder(raw: unknown): Promise<Id> {
  return deleteFolderFor(await getContext(), raw)
}

export async function uploadMedia(
  form: FormData,
): Promise<ActionResult<{ id: string; title: string }>> {
  return uploadMediaFor(await getContext(), Object.fromEntries(form))
}

export async function deleteMedia(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return deleteMediaFor(await getContext(), raw)
}

export async function saveSyllabus(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  return saveSyllabusFor(await getContext(), raw)
}

export async function saveLessonPlan(raw: unknown): Promise<Id> {
  return saveLessonPlanFor(await getContext(), raw)
}

export async function sendSurvey(raw: unknown): Promise<Id> {
  return sendSurveyFor(await getContext(), raw)
}

export async function updateSurvey(raw: unknown): Promise<Id> {
  return updateSurveyFor(await getContext(), raw)
}

export async function closeSurvey(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return closeSurveyFor(await getContext(), raw)
}

export async function answerSurvey(raw: unknown): Promise<Id> {
  return answerSurveyFor(await getContext(), raw)
}

export async function deleteSurvey(raw: unknown) {
  return deleteSurveyFor(await getContext(), raw)
}
