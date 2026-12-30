"use server"

import type { MarksStatus, QuizStatus } from "@/lib/lms-rules"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteQuizFor } from "./quizzes"
import { deleteAssignmentFor } from "./assignments"
import type { StoredFile } from "@/server/storage/storage"
import {
  deleteLessonFor,
  deleteMaterialFor,
  moveLessonFor,
  saveLessonFor,
  saveLessonRuleFor,
  setLessonPublishedFor,
  uploadLessonFileFor,
  uploadMaterialFor,
} from "./content"
import {
  markShortAnswerFor,
  recordTabSwitchFor,
  saveAnswerFor,
  startAttemptFor,
  submitAttemptFor,
} from "./attempts"
import {
  saveAssignmentFor,
  saveRubricsFor,
  setAssignmentStatusFor,
} from "./assignments"
import {
  answerQuestionFor,
  askQuestionFor,
  deleteNoteFor,
  recordViewFor,
  saveNoteFor,
  setLessonDoneFor,
} from "./learning"
import { overrideEntryFor, saveCategoriesFor } from "./gradebook"
import {
  approveMarksFor,
  returnMarksFor,
  saveMarksFor,
  sendMarksFor,
} from "./marks"
import {
  deleteQuestionFor,
  importQuestionsFor,
  saveQuestionFor,
} from "./questions"
import {
  approveQuizFor,
  closeQuizFor,
  returnQuizFor,
  saveQuizFor,
  setAccommodationFor,
  submitForApprovalFor,
} from "./quizzes"
import { markSubmissionFor, submitFor } from "./submissions"

export async function saveLesson(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveLessonFor(await getContext(), raw)
}

export async function setLessonPublished(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return setLessonPublishedFor(await getContext(), raw)
}

export async function moveLesson(
  raw: unknown,
): Promise<ActionResult<{ moved: boolean }>> {
  return moveLessonFor(await getContext(), raw)
}

export async function deleteLesson(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return deleteLessonFor(await getContext(), raw)
}

export async function saveLessonRule(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return saveLessonRuleFor(await getContext(), raw)
}

/** Form data: courseId, file. */
export async function uploadLessonFile(
  form: FormData,
): Promise<ActionResult<StoredFile>> {
  return uploadLessonFileFor(await getContext(), Object.fromEntries(form))
}

/** Form data: courseId, kind, title (optional), file. */
export async function uploadMaterial(
  form: FormData,
): Promise<ActionResult<{ id: string; title: string }>> {
  return uploadMaterialFor(await getContext(), Object.fromEntries(form))
}

export async function deleteMaterial(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return deleteMaterialFor(await getContext(), raw)
}

export async function recordView(
  raw: unknown,
): Promise<ActionResult<{ seconds: number }>> {
  return recordViewFor(await getContext(), raw)
}

export async function setLessonDone(
  raw: unknown,
): Promise<ActionResult<{ done: boolean }>> {
  return setLessonDoneFor(await getContext(), raw)
}

export async function saveNote(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return saveNoteFor(await getContext(), raw)
}

export async function deleteNote(
  raw: unknown,
): Promise<ActionResult<{ deleted: boolean }>> {
  return deleteNoteFor(await getContext(), raw)
}

export async function askQuestion(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return askQuestionFor(await getContext(), raw)
}

export async function answerQuestion(
  raw: unknown,
): Promise<ActionResult<{ answered: boolean }>> {
  return answerQuestionFor(await getContext(), raw)
}

export async function saveAssignment(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveAssignmentFor(await getContext(), raw)
}

export async function setAssignmentStatus(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return setAssignmentStatusFor(await getContext(), raw)
}

export async function saveRubrics(
  raw: unknown,
): Promise<ActionResult<{ saved: number }>> {
  return saveRubricsFor(await getContext(), raw)
}

/** Form data: assignmentId, file. */
export async function submitAssignment(
  form: FormData,
): Promise<ActionResult<{ late: boolean }>> {
  return submitFor(await getContext(), Object.fromEntries(form))
}

export async function markSubmission(
  raw: unknown,
): Promise<ActionResult<{ marks: number; penalty: number }>> {
  const result = await markSubmissionFor(await getContext(), raw)
  return result.ok
    ? {
        ok: true,
        data: { marks: result.data.marks, penalty: result.data.penalty },
      }
    : result
}

export async function saveQuestion(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean }>> {
  return saveQuestionFor(await getContext(), raw)
}

export async function deleteQuestion(
  raw: unknown,
): Promise<ActionResult<{ text: string; archived: boolean }>> {
  return deleteQuestionFor(await getContext(), raw)
}

export async function importQuestions(
  raw: unknown,
): Promise<ActionResult<{ added: number }>> {
  return importQuestionsFor(await getContext(), raw)
}

export async function saveQuiz(
  raw: unknown,
): Promise<ActionResult<{ id: string; created: boolean; status: QuizStatus }>> {
  return saveQuizFor(await getContext(), raw)
}

export async function submitQuizForApproval(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return submitForApprovalFor(await getContext(), raw)
}

export async function approveQuiz(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return approveQuizFor(await getContext(), raw)
}

export async function returnQuiz(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return returnQuizFor(await getContext(), raw)
}

export async function closeQuiz(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return closeQuizFor(await getContext(), raw)
}

export async function setAccommodation(
  raw: unknown,
): Promise<ActionResult<{ title: string }>> {
  return setAccommodationFor(await getContext(), raw)
}

// ---------- Quiz attempts ----------

export async function startAttempt(raw: unknown): Promise<
  ActionResult<{
    id: string
    attemptNo: number
    title: string
    deadline: string
    resumed: boolean
  }>
> {
  return startAttemptFor(await getContext(), raw)
}

export async function saveAnswer(
  raw: unknown,
): Promise<ActionResult<{ saved: boolean }>> {
  return saveAnswerFor(await getContext(), raw)
}

export async function submitAttempt(
  raw: unknown,
): Promise<ActionResult<{ attemptNo: number; title: string }>> {
  return submitAttemptFor(await getContext(), raw)
}

export async function recordTabSwitch(
  raw: unknown,
): Promise<ActionResult<{ tabSwitches: number }>> {
  return recordTabSwitchFor(await getContext(), raw)
}

export async function markShortAnswer(
  raw: unknown,
): Promise<ActionResult<{ name: string; title: string; score: number }>> {
  return markShortAnswerFor(await getContext(), raw)
}

// ---------- Unit marks ----------

export async function saveMarks(
  raw: unknown,
): Promise<ActionResult<{ id: string; batch: string }>> {
  return saveMarksFor(await getContext(), raw)
}

export async function sendMarks(
  raw: unknown,
): Promise<ActionResult<{ id: string; batch: string; status: MarksStatus }>> {
  return sendMarksFor(await getContext(), raw)
}

export async function approveMarks(
  raw: unknown,
): Promise<ActionResult<{ unit: string; batch: string }>> {
  return approveMarksFor(await getContext(), raw)
}

export async function returnMarks(
  raw: unknown,
): Promise<ActionResult<{ unit: string; batch: string }>> {
  return returnMarksFor(await getContext(), raw)
}

// ---------- Gradebook ----------

export async function saveCategories(
  raw: unknown,
): Promise<ActionResult<{ batch: string; summary: string }>> {
  return saveCategoriesFor(await getContext(), raw)
}

export async function overrideEntry(
  raw: unknown,
): Promise<ActionResult<{ name: string; title: string; from: number | null }>> {
  return overrideEntryFor(await getContext(), raw)
}

export async function deleteAssignment(raw: unknown) {
  return deleteAssignmentFor(await getContext(), raw)
}

export async function deleteQuiz(raw: unknown) {
  return deleteQuizFor(await getContext(), raw)
}
