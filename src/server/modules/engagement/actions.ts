"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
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
import { savePathsFor } from "./paths"
import { setLeaderboardOptOutFor } from "./points"
import { answerSurveyFor, sendSurveyFor } from "./surveys"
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

export async function savePaths(
  raw: unknown,
): Promise<ActionResult<{ count: number }>> {
  return savePathsFor(await getContext(), raw)
}

export async function setLeaderboardOptOut(
  raw: unknown,
): Promise<ActionResult<{ hidden: boolean }>> {
  return setLeaderboardOptOutFor(await getContext(), raw)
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

export async function answerSurvey(raw: unknown): Promise<Id> {
  return answerSurveyFor(await getContext(), raw)
}
