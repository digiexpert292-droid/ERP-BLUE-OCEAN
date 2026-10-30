import { batchById, courseById } from "@/lib/mock/academics"
import {
  assignments,
  attemptsFor,
  quizTotal,
  quizzes,
  submissionsFor,
  unitMarks,
  type Assignment,
  type Quiz,
} from "@/lib/mock/lms"
import { addDays } from "@/lib/time"
import type { ApprovalItem } from "@/components/lms/approvals-queue"
import type { QuizRow } from "@/components/lms/quizzes-table"
import type {
  AssignmentRow,
  BatchUnits,
} from "@/components/lms/assignments-manager"

// Serializable rows for the client LMS tables.

export function assignmentRows(
  list: Assignment[] = assignments,
): AssignmentRow[] {
  return list.map((a) => {
    const subs = submissionsFor(a)
    return {
      id: a.id,
      title: a.title,
      batch: batchById(a.batchId).code,
      unit: a.unit,
      due: a.due,
      submitted: subs.filter((s) => s.status !== "Not submitted").length,
      marked: subs.filter((s) => s.status === "Marked").length,
      students: subs.length,
      status: a.status,
    }
  })
}

export function batchUnits(batchIds: string[]): BatchUnits[] {
  return batchIds.map((id) => {
    const b = batchById(id)
    return { id: b.id, code: b.code, units: courseById(b.courseId).units }
  })
}

export function quizRows(list: Quiz[] = quizzes): QuizRow[] {
  return list.map((q) => ({
    id: q.id,
    title: q.title,
    batch: batchById(q.batchId).code,
    questions: q.questionIds.length,
    marks: quizTotal(q),
    timeLimit: q.timeLimit,
    opens: q.opens,
    closes: q.closes,
    attempts: attemptsFor(q).filter((a) => a.score !== undefined).length,
    status: q.status,
    createdBy: q.createdBy,
  }))
}

export function batchOptions(batchIds: string[]) {
  return batchIds.map((id) => {
    const b = batchById(id)
    return {
      id: b.id,
      code: b.code,
      courseId: b.courseId,
      units: courseById(b.courseId).units,
    }
  })
}

export function approvalItems(hrefBase: string): ApprovalItem[] {
  return [
    ...quizzes
      .filter((q) => q.status === "Pending approval")
      .map((q) => ({
        id: q.id,
        kind: "Quiz" as const,
        title: q.title,
        batch: batchById(q.batchId).code,
        by: q.createdBy,
        date: addDays(q.opens, -7),
        detail: `${q.questionIds.length} questions · opens ${q.opens}`,
        href: `${hrefBase}/${q.id}`,
      })),
    ...unitMarks
      .filter((m) => m.status === "Sent for approval")
      .map((m) => ({
        id: m.id,
        kind: "Marks" as const,
        title: m.unit,
        batch: batchById(m.batchId).code,
        by: m.enteredBy,
        date: m.updated,
        detail: "unit marks",
      })),
  ]
}
