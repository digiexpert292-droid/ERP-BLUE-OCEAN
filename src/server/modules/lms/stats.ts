import "server-only"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { canDo, requirePermission } from "@/server/guards/guards"
import { myQuizzes, type MyQuiz } from "./attempts"
import { myCourses, type MyCourse } from "./learning"
import { assessmentScope } from "./scope"
import { myAssignments, type MyAssignment } from "./submissions"

// Learning figures for the dashboards: what a student has to do next, what a
// trainer has to mark, and what waits on the desk's approval.

/** Days ahead the student home looks for work that is due. */
export const DUE_SOON_DAYS = 7

export type StudentLearning = {
  /** Own unsubmitted assignments due from today to a week ahead. */
  dueSoon: MyAssignment[]
  /** Quizzes open now that the student can still start or resume. */
  openQuizzes: MyQuiz[]
  progress: Pick<MyCourse, "id" | "name" | "batchCode" | "percent">[]
}

export async function studentLearning(ctx: Context): Promise<StudentLearning> {
  const today = campusToday()
  const until = addDays(today, DUE_SOON_DAYS)
  const [assignments, quizzes, courses] = await Promise.all([
    myAssignments(ctx),
    myQuizzes(ctx),
    myCourses(ctx),
  ])
  return {
    dueSoon: assignments.filter(
      (a) =>
        a.status === "Published" &&
        a.submission === "Not submitted" &&
        a.due >= today &&
        a.due <= until,
    ),
    openQuizzes: quizzes
      .filter(
        (q) =>
          q.state === "Open" &&
          (q.inProgress || q.attemptsUsed < q.maxAttempts),
      )
      .sort((a, b) => a.closes.localeCompare(b.closes)),
    progress: courses.map(({ id, name, batchCode, percent }) => ({
      id,
      name,
      batchCode,
      percent,
    })),
  }
}

export type TrainerLearning = {
  /** Submitted work with no marks yet. */
  submissions: number
  /** Assignments those submissions belong to. */
  assignments: number
  /** Written quiz answers waiting for marks. */
  writtenAnswers: number
  /** Unit mark sheets sent for approval. */
  sheetsSent: number
  /** Unit mark sheets returned for changes. */
  sheetsReturned: number
}

const manual = ["SHORT_ANSWER", "ESSAY", "FILE_RESPONSE"] as const

/** Marking work in the batches the viewer manages (all batches with full access). */
export async function trainerLearning(ctx: Context): Promise<TrainerLearning> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length)
    return {
      submissions: 0,
      assignments: 0,
      writtenAnswers: 0,
      sheetsSent: 0,
      sheetsReturned: 0,
    }
  const inScope = scope ? { batchId: { in: scope } } : {}
  const [unmarked, written, sheets] = await Promise.all([
    ctx.db.submission.findMany({
      where: { marks: null, assignment: inScope },
      select: { assignmentId: true },
    }),
    ctx.db.quizAnswer.findMany({
      where: {
        marks: null,
        question: { type: { in: [...manual] } },
        attempt: { submittedAt: { not: null }, quiz: inScope },
      },
      select: { response: true },
    }),
    ctx.db.unitMarkSheet.groupBy({
      by: ["status"],
      where: { ...inScope, status: { in: ["SENT_FOR_APPROVAL", "RETURNED"] } },
      _count: { _all: true },
    }),
  ])
  const sheetCount = (status: string) =>
    sheets.find((s) => s.status === status)?._count._all ?? 0
  return {
    submissions: unmarked.length,
    assignments: new Set(unmarked.map((s) => s.assignmentId)).size,
    // A written question left blank has nothing to mark.
    writtenAnswers: written.filter((a) => a.response !== null).length,
    sheetsSent: sheetCount("SENT_FOR_APPROVAL"),
    sheetsReturned: sheetCount("RETURNED"),
  }
}

export type LearningApproval = { label: string; count: number; href: string }

/** Quizzes and unit marks waiting on approval; only for full access. */
export async function deskLearning(ctx: Context): Promise<LearningApproval[]> {
  if (!(await canDo(ctx, "assessments", "full"))) return []
  const [quizzes, sheets] = await Promise.all([
    ctx.db.quiz.count({ where: { status: "PENDING_APPROVAL" } }),
    ctx.db.unitMarkSheet.count({ where: { status: "SENT_FOR_APPROVAL" } }),
  ])
  return [
    { label: "Quizzes", count: quizzes, href: "/admin/quizzes?tab=approvals" },
    {
      label: "Unit marks",
      count: sheets,
      href: "/admin/quizzes?tab=approvals",
    },
  ]
}
