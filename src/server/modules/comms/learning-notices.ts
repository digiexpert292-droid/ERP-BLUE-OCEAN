import "server-only"
import type { RuleKey } from "@/lib/comms-rules"
import { campusClock, formatDate } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { usersWithFull } from "@/server/people/full-access"
import { batchStudentUsers, notifyRule } from "./notifications"

// Automatic notices about teaching work: what a student has to do or got
// back, what a trainer got back or was asked, and what waits on the
// coordinator. Called after the save committed; the person who did it is
// never told about their own action.

const day = (d: Date) => formatDate(campusClock(d).date)

const APPROVALS = "/admin/quizzes?tab=approvals"

/** Sends a rule to everyone but the person who just acted. */
function tell(
  ctx: Context,
  key: RuleKey,
  userIds: (string | null)[],
  values: Record<string, string>,
  link: string,
) {
  const me = ctx.viewer?.membershipId
  return notifyRule(ctx, key, {
    userIds: userIds.filter((id): id is string => !!id && id !== me),
    values,
    link,
  })
}

/** Login ids of the trainers of these batches. */
export async function batchTrainerUsers(
  ctx: Context,
  batch: { id: string } | { courseId: string; studentId: string },
): Promise<string[]> {
  const rows = await ctx.db.batchTrainer.findMany({
    where: {
      trainer: { userId: { not: null } },
      ...("id" in batch
        ? { batchId: batch.id }
        : {
            batch: {
              courseId: batch.courseId,
              enrolments: {
                some: {
                  studentId: batch.studentId,
                  status: { not: "CANCELLED" },
                },
              },
            },
          }),
    },
    select: { trainer: { select: { userId: true } } },
  })
  return [...new Set(rows.map((r) => r.trainer.userId!))]
}

/** Who made the work when they are one of the batch's trainers, else all of them. */
async function workOwners(
  ctx: Context,
  batchId: string,
  madeBy: string | null,
): Promise<string[]> {
  const trainers = await batchTrainerUsers(ctx, { id: batchId })
  return madeBy && trainers.includes(madeBy) ? [madeBy] : trainers
}

// ---------- Students ----------

/** A quiz was published: tell the batch's students. */
export async function notifyQuizPublished(ctx: Context, quizId: string) {
  const q = await ctx.db.quiz.findFirst({
    where: { id: quizId },
    select: { batchId: true, title: true, opensAt: true, closesAt: true },
  })
  if (!q) return 0
  return tell(
    ctx,
    "quiz",
    await batchStudentUsers(ctx.db, q.batchId),
    { quiz: q.title, opens: day(q.opensAt), closes: day(q.closesAt) },
    "/student/quizzes",
  )
}

/** An assignment was marked: tell its student. */
export async function notifyWorkMarked(ctx: Context, submissionId: string) {
  const s = await ctx.db.submission.findFirst({
    where: { id: submissionId },
    select: {
      marks: true,
      student: { select: { userId: true } },
      assignment: { select: { id: true, title: true, maxMarks: true } },
    },
  })
  if (!s || s.marks === null) return 0
  return tell(
    ctx,
    "work-marked",
    [s.student.userId],
    {
      assignment: s.assignment.title,
      score: `${s.marks}/${s.assignment.maxMarks}`,
    },
    `/student/assignments/${s.assignment.id}`,
  )
}

/** A survey was sent: tell the students it is for. */
export async function notifySurveySent(
  ctx: Context,
  survey: { title: string; closes: string },
  audience: { courseId?: string; batchId?: string },
) {
  const students = await ctx.db.student.findMany({
    where: {
      userId: { not: null },
      status: { not: "WITHDRAWN" },
      ...(audience.batchId || audience.courseId
        ? {
            enrolments: {
              some: {
                status: { not: "CANCELLED" },
                ...(audience.batchId
                  ? { batchId: audience.batchId }
                  : { batch: { courseId: audience.courseId } }),
              },
            },
          }
        : {}),
    },
    select: { userId: true },
  })
  return tell(
    ctx,
    "survey",
    students.map((s) => s.userId),
    { survey: survey.title, closes: formatDate(survey.closes) },
    "/student/surveys",
  )
}

// ---------- Lesson questions ----------

async function lessonQuestion(ctx: Context, id: string) {
  const q = await ctx.db.lessonQuestion.findFirst({ where: { id } })
  if (!q) return null
  const [lesson, student] = await Promise.all([
    ctx.db.lesson.findFirst({
      where: { id: q.lessonId },
      select: { title: true, courseId: true },
    }),
    ctx.db.student.findFirst({
      where: { id: q.studentId },
      select: { id: true, name: true, userId: true },
    }),
  ])
  return lesson && student ? { lesson, student } : null
}

/** A student asked about a lesson: tell their trainers on that course. */
export async function notifyQuestionAsked(ctx: Context, questionId: string) {
  const q = await lessonQuestion(ctx, questionId)
  if (!q) return 0
  return tell(
    ctx,
    "question-asked",
    await batchTrainerUsers(ctx, {
      courseId: q.lesson.courseId,
      studentId: q.student.id,
    }),
    { student_name: q.student.name, lesson: q.lesson.title },
    "/trainer/lessons",
  )
}

/** A question got its answer: tell the student who asked. */
export async function notifyQuestionAnswered(ctx: Context, questionId: string) {
  const q = await lessonQuestion(ctx, questionId)
  if (!q) return 0
  return tell(
    ctx,
    "question-answered",
    [q.student.userId],
    { lesson: q.lesson.title },
    `/student/courses/${q.lesson.courseId}`,
  )
}

// ---------- Approval ----------

/** Unit marks wait for approval: tell the coordinators. */
export async function notifyMarksSent(ctx: Context, sheetId: string) {
  const s = await ctx.db.unitMarkSheet.findFirst({
    where: { id: sheetId },
    select: { unit: true, batch: { select: { code: true } } },
  })
  if (!s) return 0
  return tell(
    ctx,
    "approval-needed",
    await usersWithFull(ctx.db, "assessments"),
    {
      work: `${s.unit} marks`,
      batch_code: s.batch.code,
      from: ctx.viewer?.name ?? "a trainer",
    },
    APPROVALS,
  )
}

/** Unit marks were approved, returned or reopened: tell their trainer. */
export async function notifyMarksReviewed(ctx: Context, sheetId: string) {
  const s = await ctx.db.unitMarkSheet.findFirst({
    where: { id: sheetId },
    select: {
      unit: true,
      status: true,
      reviewNote: true,
      enteredById: true,
      batchId: true,
      batch: { select: { code: true } },
    },
  })
  if (!s) return 0
  const approved = s.status === "APPROVED"
  return tell(
    ctx,
    "work-reviewed",
    await workOwners(ctx, s.batchId, s.enteredById),
    {
      work: `${s.batch.code} ${s.unit} marks`,
      result: approved ? "approved" : "returned to you",
      note: approved ? "They are final now." : (s.reviewNote ?? ""),
    },
    "/trainer/marks",
  )
}

/** A quiz waits for approval: tell the coordinators. */
export async function notifyQuizSent(ctx: Context, quizId: string) {
  const q = await ctx.db.quiz.findFirst({
    where: { id: quizId },
    select: { title: true, batch: { select: { code: true } } },
  })
  if (!q) return 0
  return tell(
    ctx,
    "approval-needed",
    await usersWithFull(ctx.db, "assessments"),
    {
      work: `Quiz “${q.title}”`,
      batch_code: q.batch.code,
      from: ctx.viewer?.name ?? "a trainer",
    },
    APPROVALS,
  )
}

/** A waiting quiz was approved or returned: tell its trainer. */
export async function notifyQuizReviewed(ctx: Context, quizId: string) {
  const q = await ctx.db.quiz.findFirst({
    where: { id: quizId },
    select: {
      title: true,
      status: true,
      returnNote: true,
      createdById: true,
      batchId: true,
      batch: { select: { code: true } },
    },
  })
  if (!q) return 0
  const approved = q.status === "PUBLISHED"
  return tell(
    ctx,
    "work-reviewed",
    await workOwners(ctx, q.batchId, q.createdById),
    {
      work: `${q.batch.code} quiz “${q.title}”`,
      result: approved ? "approved" : "returned to you",
      note: approved
        ? "Students can see it from its opening date."
        : (q.returnNote ?? ""),
    },
    `/trainer/quizzes/${quizId}`,
  )
}
