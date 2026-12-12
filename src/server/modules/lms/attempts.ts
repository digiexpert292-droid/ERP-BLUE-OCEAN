import "server-only"
import { z } from "zod"
import {
  attemptQuestion,
  drawFromPools,
  manualTypes,
  markAnswer,
  quizScore,
  responseFits,
  type AttemptQuestion,
  type Question,
  type QuestionType,
  type QuizOptions,
  type Response,
} from "@/lib/lms-rules"
import { campusClock } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { syncGradeItem } from "./gradebook"
import { questionFromDb } from "./questions"
import { optionsFor } from "./quizzes"
import { assertBatchWork, assessmentScope, currentStudent } from "./scope"

// A student's quiz attempts. Starting draws the student's questions and fixes
// a server deadline (time limit plus any extra time, never past closing);
// answers save one at a time and are refused once the deadline has passed.
// Objective answers are marked on submit; written answers are marked later by
// staff, which raises the attempt's score. An attempt left open past its
// deadline is closed and scored the next time anyone reads it.

/** Allowance for a save that leaves the browser just before the deadline. */
export const GRACE_MS = 30_000

const isManual = (type: QuestionType) => manualTypes.includes(type)
const round2 = (n: number) => Math.round(n * 100) / 100
const overdue = (a: { deadlineAt: Date }) =>
  Date.now() > a.deadlineAt.getTime() + GRACE_MS

// ---------- Marking ----------

/** Objective marks (after negative marking) plus the written answers marked so far. */
async function scoreOf(tx: TenantTx, attemptId: string): Promise<number> {
  const a = await tx.quizAttempt.findFirstOrThrow({
    where: { id: attemptId },
    include: { answers: true },
  })
  const [rows, settings] = await Promise.all([
    tx.question.findMany({ where: { id: { in: a.questionIds } } }),
    tx.quizSettings.findFirst({
      where: { quizId: a.quizId },
      select: { negativeFraction: true },
    }),
  ])
  const byId = new Map(rows.map((r) => [r.id, questionFromDb(r)]))
  const answer = new Map(a.answers.map((x) => [x.questionId, x]))
  const items = a.questionIds
    .filter((id) => byId.has(id))
    .map((id) => ({
      q: byId.get(id)!,
      r: (answer.get(id)?.response ?? null) as Response,
    }))
  const objective = quizScore(items, {
    negative: Number(settings?.negativeFraction ?? 0),
  }).score
  const written = a.answers
    .filter((x) => isManual(byId.get(x.questionId)!.type) && x.marks !== null)
    .reduce((n, x) => n + Number(x.marks), 0)
  return round2(objective + written)
}

/** Marks the objective answers and records the attempt as submitted. */
async function finish(
  tx: TenantTx,
  attemptId: string,
  submittedAt: Date,
): Promise<void> {
  const answers = await tx.quizAnswer.findMany({
    where: { attemptId },
    include: { question: true },
  })
  for (const a of answers) {
    const q = questionFromDb(a.question)
    if (isManual(q.type)) continue
    await tx.quizAnswer.updateMany({
      where: { attemptId, questionId: a.questionId },
      data: { marks: markAnswer(q, a.response as Response).marks },
    })
  }
  // Only the first close counts (a submit and a read can meet).
  const closed = await tx.quizAttempt.updateMany({
    where: { id: attemptId, submittedAt: null },
    data: { submittedAt, score: await scoreOf(tx, attemptId) },
  })
  if (closed.count) {
    const { quizId } = await tx.quizAttempt.findFirstOrThrow({
      where: { id: attemptId },
      select: { quizId: true },
    })
    await syncGradeItem(tx, { kind: "QUIZ", sourceId: quizId })
  }
}

/** Closes and scores an attempt left open past its deadline; true if it did. */
export async function closeOverdue(
  tx: TenantTx,
  attemptId: string,
): Promise<boolean> {
  const a = await tx.quizAttempt.findFirst({ where: { id: attemptId } })
  if (!a || a.submittedAt || !overdue(a)) return false
  await finish(tx, a.id, a.deadlineAt)
  return true
}

/** Closes every overdue attempt matching `where` before a read. */
async function closeOverdueAttempts(
  ctx: Context,
  where: { quizId?: string; studentId?: string },
): Promise<void> {
  const stale = await ctx.db.quizAttempt.findMany({
    where: {
      ...where,
      submittedAt: null,
      deadlineAt: { lt: new Date(Date.now() - GRACE_MS) },
    },
    select: { id: true },
  })
  for (const a of stale)
    await ctx.db.$transaction((tx) => closeOverdue(tx, a.id))
}

// ---------- Student reads ----------

type QuizRowForStudent = {
  status: string
  opensAt: Date
  closesAt: Date
  resultsImmediate: boolean
}

const closedFor = (q: QuizRowForStudent) =>
  q.status === "CLOSED" || Date.now() > q.closesAt.getTime()

const openNow = (q: QuizRowForStudent) =>
  q.status === "PUBLISHED" &&
  Date.now() >= q.opensAt.getTime() &&
  Date.now() <= q.closesAt.getTime()

/**
 * Students see their score straight after submitting when the quiz shows
 * results immediately; otherwise once the quiz has closed.
 */
const resultsShown = (q: QuizRowForStudent, o: QuizOptions) =>
  (q.resultsImmediate && o.review !== "Nothing") || closedFor(q)

export type QuizState = "Open" | "Upcoming" | "Closed"

const stateOf = (q: QuizRowForStudent): QuizState =>
  closedFor(q) ? "Closed" : openNow(q) ? "Open" : "Upcoming"

export type MyQuiz = {
  id: string
  title: string
  timeLimit: number
  /** Questions each student gets. */
  questions: number
  opens: string
  closes: string
  state: QuizState
  maxAttempts: number
  attemptsUsed: number
  inProgress: boolean
  /** Latest submitted score, once results are shown. */
  score?: number
  max?: number
}

/** Published and closed quizzes of the student's batches. */
export async function myQuizzes(ctx: Context): Promise<MyQuiz[]> {
  await requirePermission(ctx, "assessments", "view")
  const student = await currentStudent(ctx.db, ctx)
  if (!student?.batchIds.length) return []
  await closeOverdueAttempts(ctx, { studentId: student.id })
  const rows = await ctx.db.quiz.findMany({
    where: {
      batchId: { in: student.batchIds },
      status: { in: ["PUBLISHED", "CLOSED"] },
    },
    orderBy: { opensAt: "asc" },
    include: {
      questions: {
        select: { question: { select: { id: true, marks: true } } },
      },
      attempts: {
        where: { studentId: student.id },
        orderBy: { attemptNo: "asc" },
      },
    },
  })
  return Promise.all(
    rows.map(async (q) => {
      const options = await optionsFor(ctx.db, q.id)
      const marksOf = new Map(
        q.questions.map((x) => [x.question.id, x.question.marks]),
      )
      const last = q.attempts.filter((a) => a.submittedAt).at(-1)
      const shown = last && resultsShown(q, options)
      return {
        id: q.id,
        title: q.title,
        timeLimit: q.timeLimitMinutes,
        questions: options.draw ?? q.questions.length,
        opens: campusClock(q.opensAt).date,
        closes: campusClock(q.closesAt).date,
        state: stateOf(q),
        maxAttempts: q.maxAttempts,
        attemptsUsed: q.attempts.length,
        inProgress: q.attempts.some((a) => !a.submittedAt),
        ...(shown
          ? {
              score: Number(last.score ?? 0),
              max: last.questionIds.reduce(
                (n, id) => n + (marksOf.get(id) ?? 0),
                0,
              ),
            }
          : {}),
      }
    }),
  )
}

export type ReviewItem = {
  text: string
  max: number
  marks?: number
  state: "Right" | "Partly right" | "Wrong" | "Not answered" | "To mark"
}

export type AttemptResult = {
  attemptNo: number
  submitted: string
  score: number
  max: number
  /** Written answers still waiting for the trainer. */
  pendingManual: number
  /** Question by question, when the quiz shows answers and marks. */
  review?: ReviewItem[]
}

export type MyQuizView = {
  id: string
  title: string
  timeLimit: number
  extraMinutes: number
  questions: number
  /** Total marks, when every student gets every question. */
  marks?: number
  opens: string
  closes: string
  state: QuizState
  maxAttempts: number
  attemptsUsed: number
  /** A new attempt may start now. */
  canStart: boolean
  options: QuizOptions
  /** The attempt in progress, with the student's saved answers. */
  current?: {
    id: string
    /** ISO time answers stop being accepted. */
    deadline: string
    questions: AttemptQuestion[]
    sections: { title: string; questionIds: string[] }[]
    answers: Record<string, Response>
    seconds: Record<string, number>
    tabSwitches: number
  }
  /** Submitted attempts, once results are shown. */
  results: AttemptResult[]
  resultsShown: boolean
}

function reviewState(
  q: Question,
  answer: { response: unknown; marks: unknown } | undefined,
): ReviewItem["state"] {
  if (!answer || answer.response === null) return "Not answered"
  if (answer.marks === null) return "To mark"
  const marks = Number(answer.marks)
  if (marks >= q.marks) return "Right"
  return marks > 0 ? "Partly right" : "Wrong"
}

/** One of the student's quizzes with their attempt in progress and results, or null. */
export async function myQuiz(
  ctx: Context,
  id: string,
): Promise<MyQuizView | null> {
  await requirePermission(ctx, "assessments", "view")
  const student = await currentStudent(ctx.db, ctx)
  if (!student?.batchIds.length) return null
  await closeOverdueAttempts(ctx, { quizId: id, studentId: student.id })
  const q = await ctx.db.quiz.findFirst({
    where: {
      id,
      batchId: { in: student.batchIds },
      status: { in: ["PUBLISHED", "CLOSED"] },
    },
    include: {
      questions: { orderBy: { position: "asc" }, include: { question: true } },
      attempts: {
        where: { studentId: student.id },
        orderBy: { attemptNo: "asc" },
        include: { answers: true },
      },
    },
  })
  if (!q) return null
  const [options, extra, sections] = await Promise.all([
    optionsFor(ctx.db, q.id),
    ctx.db.quizAccommodation.findFirst({
      where: { quizId: q.id, studentId: student.id },
    }),
    ctx.db.quizSection.findMany({
      where: { quizId: q.id },
      orderBy: { sortOrder: "asc" },
    }),
  ])
  const bank = new Map(
    q.questions.map((x) => [x.questionId, questionFromDb(x.question)]),
  )
  const pick = (ids: string[]) =>
    ids.map((qid) => bank.get(qid)).filter((x): x is Question => !!x)

  const open = q.attempts.find((a) => !a.submittedAt)
  const shown = resultsShown(q, options)
  const results = shown
    ? q.attempts
        .filter((a) => a.submittedAt)
        .map((a) => {
          const answer = new Map(a.answers.map((x) => [x.questionId, x]))
          const list = pick(a.questionIds)
          return {
            attemptNo: a.attemptNo,
            submitted: campusClock(a.submittedAt!).date,
            score: Number(a.score ?? 0),
            max: list.reduce((n, x) => n + x.marks, 0),
            pendingManual: list.filter((x) => {
              const given = answer.get(x.id)
              return (
                isManual(x.type) &&
                given?.response != null &&
                given.marks === null
              )
            }).length,
            ...(options.review === "Answers and marks"
              ? {
                  review: list.map((x) => {
                    const given = answer.get(x.id)
                    return {
                      text: x.text,
                      max: x.marks,
                      marks:
                        given?.marks != null ? Number(given.marks) : undefined,
                      state: reviewState(x, given),
                    }
                  }),
                }
              : {}),
          }
        })
    : []

  let current: MyQuizView["current"]
  if (open) {
    const list = pick(open.questionIds)
    current = {
      id: open.id,
      deadline: open.deadlineAt.toISOString(),
      questions: list.map(attemptQuestion),
      sections: sections
        .map((s) => ({
          title: s.title,
          questionIds: list.filter((x) => x.unit === s.title).map((x) => x.id),
        }))
        .filter((s) => s.questionIds.length),
      answers: Object.fromEntries(
        open.answers.map((x) => [x.questionId, x.response as Response]),
      ),
      seconds: Object.fromEntries(
        open.answers.map((x) => [x.questionId, x.seconds]),
      ),
      tabSwitches: open.tabSwitches,
    }
  }

  return {
    id: q.id,
    title: q.title,
    timeLimit: q.timeLimitMinutes,
    extraMinutes: extra?.extraMinutes ?? 0,
    questions: options.draw ?? q.questions.length,
    marks: options.draw
      ? undefined
      : [...bank.values()].reduce((n, x) => n + x.marks, 0),
    opens: campusClock(q.opensAt).date,
    closes: campusClock(q.closesAt).date,
    state: stateOf(q),
    maxAttempts: q.maxAttempts,
    attemptsUsed: q.attempts.length,
    canStart: !open && openNow(q) && q.attempts.length < q.maxAttempts,
    options,
    current,
    results,
    resultsShown: shown,
  }
}

// ---------- Student saves ----------

/** The student's own attempt, or a refusal. */
async function ownAttempt(tx: TenantTx, ctx: Context, attemptId: string) {
  const student = await currentStudent(tx, ctx)
  const a = student
    ? await tx.quizAttempt.findFirst({
        where: { id: attemptId, studentId: student.id },
        include: { quiz: { select: { title: true } } },
      })
    : null
  if (!a) throw new ActionError("This attempt is not yours.")
  return a
}

/** The questions a student gets: drawn, shuffled and grouped by unit as the quiz says. */
async function drawQuestions(
  tx: TenantTx,
  quiz: {
    id: string
    shuffle: boolean
    questions: { questionId: string; question: { unit: string } }[]
  },
  seed: string,
): Promise<string[]> {
  const [pool, sections] = await Promise.all([
    tx.questionPool.findFirst({
      where: { quizId: quiz.id },
      include: { items: { select: { questionId: true } } },
    }),
    tx.quizSection.findMany({
      where: { quizId: quiz.id },
      orderBy: { sortOrder: "asc" },
    }),
  ])
  const all = quiz.questions.map((x) => x.questionId)
  const picked = new Set(
    pool
      ? drawFromPools(
          [
            {
              id: pool.id,
              questionIds: pool.items.map((i) => i.questionId),
              draw: pool.draw,
            },
          ],
          seed,
        )
      : all,
  )
  const chosen = all.filter((id) => picked.has(id))
  let ids = quiz.shuffle
    ? drawFromPools(
        [{ id: "order", questionIds: chosen, draw: chosen.length }],
        seed,
      )
    : chosen
  if (sections.length) {
    const unitOf = new Map(
      quiz.questions.map((x) => [x.questionId, x.question.unit]),
    )
    const rank = (id: string) => {
      const i = sections.findIndex((s) => s.title === unitOf.get(id))
      return i < 0 ? sections.length : i
    }
    // A stable sort keeps the shuffled order inside each section.
    ids = [...ids].sort((a, b) => rank(a) - rank(b))
  }
  return ids
}

type StartedAttempt = {
  id: string
  attemptNo: number
  title: string
  /** ISO time answers stop being accepted. */
  deadline: string
  resumed: boolean
}

/**
 * Starts the student's next attempt, or returns the one in progress. Two
 * starts at once (a double click) insert the same attempt number: the second
 * insert waits for the first and then skips, so both get the one attempt.
 */
export function startAttemptFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ quizId: z.string().min(1) }),
      module: "assessments",
      // Students hold "own" access; the quiz must be on their batch.
      permission: { module: "assessments", level: "view" },
      audit: (_input, r: StartedAttempt) => ({
        action: "create",
        module: "assessments",
        recordType: "quiz_attempt",
        recordId: r.id,
        summary: `${r.resumed ? "Went back to" : "Started"} attempt ${r.attemptNo} on “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const student = await currentStudent(tx, ctx)
      if (!student) throw new ActionError("Only students take quizzes.")
      const quiz = await tx.quiz.findFirst({
        where: {
          id: input.quizId,
          batchId: { in: student.batchIds },
          status: { in: ["PUBLISHED", "CLOSED"] },
        },
        include: {
          questions: {
            orderBy: { position: "asc" },
            select: { questionId: true, question: { select: { unit: true } } },
          },
        },
      })
      if (!quiz) throw new ActionError("This quiz is not open to you.")
      const key = { quizId: quiz.id, studentId: student.id }
      const mine = await tx.quizAttempt.findMany({
        where: key,
        orderBy: { attemptNo: "asc" },
      })
      const open = mine.find((a) => !a.submittedAt)
      if (open && !overdue(open))
        return {
          id: open.id,
          attemptNo: open.attemptNo,
          title: quiz.title,
          deadline: open.deadlineAt.toISOString(),
          resumed: true,
        }
      if (open) await closeOverdue(tx, open.id)

      if (!openNow(quiz)) throw new ActionError("This quiz is not open now.")
      if (mine.length >= quiz.maxAttempts)
        throw new ActionError(
          quiz.maxAttempts === 1
            ? "You have already taken this quiz."
            : `You have used all ${quiz.maxAttempts} attempts.`,
        )
      const attemptNo = mine.length + 1
      const extra = await tx.quizAccommodation.findFirst({ where: key })
      const startedAt = new Date()
      const minutes = quiz.timeLimitMinutes + (extra?.extraMinutes ?? 0)
      const deadlineAt = new Date(
        Math.min(
          startedAt.getTime() + minutes * 60_000,
          quiz.closesAt.getTime(),
        ),
      )
      await tx.quizAttempt.createMany({
        data: [
          {
            ...key,
            tenantId: ctx.tenantId,
            attemptNo,
            startedAt,
            deadlineAt,
            questionIds: await drawQuestions(
              tx,
              quiz,
              `${student.id}:${quiz.id}:${attemptNo}`,
            ),
          },
        ],
        skipDuplicates: true,
      })
      const a = await tx.quizAttempt.findFirstOrThrow({
        where: { ...key, attemptNo },
      })
      return {
        id: a.id,
        attemptNo,
        title: quiz.title,
        deadline: a.deadlineAt.toISOString(),
        resumed: false,
      }
    },
    raw,
  )
}

const text = (max: number) => z.string().max(max)

const responseSchema = z.union([
  z.null(),
  z.number().int().min(0).max(100),
  z.array(z.number().int().min(0).max(100)).max(100),
  text(20_000),
  z.array(text(500)).max(100),
  z.record(text(500), text(500)),
])

/** Saves (or clears) one answer while the attempt is running. */
export function saveAnswerFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        attemptId: z.string().min(1),
        questionId: z.string().min(1),
        response: responseSchema,
        /** Seconds spent on the question so far. */
        seconds: z.number().int().min(0).max(86_400).default(0),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
    },
    async ({ tx }, input) => {
      const a = await ownAttempt(tx, ctx, input.attemptId)
      if (a.submittedAt)
        throw new ActionError("This attempt is already submitted.")
      if (overdue(a))
        throw new ActionError("Time is up; this answer was not saved.")
      if (!a.questionIds.includes(input.questionId))
        throw new ActionError("This question is not in your quiz.")
      const row = await tx.question.findFirstOrThrow({
        where: { id: input.questionId },
      })
      const response = input.response as Response
      if (!responseFits(questionFromDb(row), response))
        throw new ActionError("This answer does not fit the question.")

      const where = { attemptId: a.id, questionId: input.questionId }
      if (response === null) {
        await tx.quizAnswer.deleteMany({ where })
        return { saved: true }
      }
      const existing = await tx.quizAnswer.findFirst({ where })
      const seconds = Math.max(existing?.seconds ?? 0, input.seconds)
      if (existing)
        await tx.quizAnswer.updateMany({ where, data: { response, seconds } })
      else
        await tx.quizAnswer.create({
          data: { ...where, tenantId: ctx.tenantId, response, seconds },
        })
      return { saved: true }
    },
    raw,
  )
}

/** Submits the attempt and marks its objective answers. */
export function submitAttemptFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ attemptId: z.string().min(1) }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { attemptNo: number; title: string }) => ({
        action: "update",
        module: "assessments",
        recordType: "quiz_attempt",
        recordId: input.attemptId,
        summary: `Submitted attempt ${r.attemptNo} on “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const a = await ownAttempt(tx, ctx, input.attemptId)
      if (a.submittedAt)
        throw new ActionError("This attempt is already submitted.")
      // Past the deadline, only what was saved in time counts.
      await finish(tx, a.id, overdue(a) ? a.deadlineAt : new Date())
      return { attemptNo: a.attemptNo, title: a.quiz.title }
    },
    raw,
  )
}

/** Records the student leaving the quiz tab or full screen (lockdown). */
export function recordTabSwitchFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        attemptId: z.string().min(1),
        kind: z.enum(["TAB_SWITCH", "FULLSCREEN_EXIT"]).default("TAB_SWITCH"),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
    },
    async ({ tx }, input) => {
      const a = await ownAttempt(tx, ctx, input.attemptId)
      if (a.submittedAt || overdue(a)) return { tabSwitches: a.tabSwitches }
      await tx.attemptEvent.create({
        data: { tenantId: ctx.tenantId, attemptId: a.id, kind: input.kind },
      })
      if (input.kind !== "TAB_SWITCH") return { tabSwitches: a.tabSwitches }
      const updated = await tx.quizAttempt.update({
        where: { id: a.id },
        data: { tabSwitches: { increment: 1 } },
      })
      return { tabSwitches: updated.tabSwitches }
    },
    raw,
  )
}

// ---------- Staff ----------

/** Marks one written answer and recomputes the attempt's score. */
export function markShortAnswerFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        attemptId: z.string().min(1),
        questionId: z.string().min(1),
        marks: z
          .number()
          .min(0, "Marks cannot be below 0.")
          .multipleOf(0.5, "Use whole or half marks."),
      }),
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { name: string; title: string; score: number }) => ({
        action: "update",
        module: "assessments",
        recordType: "quiz_attempt",
        recordId: input.attemptId,
        summary: `Marked a written answer of ${r.name} on “${r.title}”: ${input.marks} (score ${r.score})`,
      }),
    },
    async ({ tx }, input) => {
      const a = await tx.quizAttempt.findFirst({
        where: { id: input.attemptId },
        include: {
          quiz: { select: { batchId: true, title: true } },
          student: { select: { name: true } },
        },
      })
      if (!a) throw new ActionError("This attempt no longer exists.")
      await assertBatchWork(ctx, a.quiz.batchId, "marks.edit")
      if (!a.submittedAt)
        throw new ActionError("The student is still answering this quiz.")
      const where = { attemptId: a.id, questionId: input.questionId }
      const answer = await tx.quizAnswer.findFirst({
        where,
        include: { question: true },
      })
      if (!answer || answer.response === null)
        throw new ActionError("The student did not answer this question.")
      const q = questionFromDb(answer.question)
      if (!isManual(q.type))
        throw new ActionError("This question is marked automatically.")
      if (input.marks > q.marks)
        throw new ActionError(`This question is out of ${q.marks}.`, {
          marks: [`This question is out of ${q.marks}.`],
        })
      await tx.quizAnswer.updateMany({
        where,
        data: { marks: input.marks, markedById: ctx.viewer!.membershipId },
      })
      const score = await scoreOf(tx, a.id)
      await tx.quizAttempt.update({ where: { id: a.id }, data: { score } })
      await syncGradeItem(tx, { kind: "QUIZ", sourceId: a.quizId })
      return { name: a.student.name, title: a.quiz.title, score }
    },
    raw,
  )
}

export type QuizResults = {
  attempts: {
    id: string
    name: string
    attemptNo: number
    started: string
    submitted?: string
    score?: number
    max: number
    pendingManual: number
    tabSwitches: number
  }[]
  /** How each question went across submitted attempts. */
  items: {
    questionId: string
    text: string
    type: QuestionType
    /** Attempts that got the question. */
    seen: number
    answered: number
    /** Share of those attempts with full marks; null for written answers. */
    correctPercent: number | null
    averageSeconds: number | null
  }[]
  /** Lockdown log: when students left the quiz tab or full screen. */
  events: {
    id: string
    name: string
    kind: "Left the tab" | "Left full screen"
    at: string
  }[]
  /** Written answers to mark, unmarked first. */
  toMark: {
    attemptId: string
    questionId: string
    name: string
    attemptNo: number
    question: string
    answer: string
    max: number
    marks?: number
  }[]
}

const at = (d: Date) => {
  const c = campusClock(d)
  return `${c.date} ${c.time}`
}

/** Attempts, question statistics, the lockdown log and written answers of a quiz the viewer manages. */
export async function quizResults(
  ctx: Context,
  quizId: string,
): Promise<QuizResults | null> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return null
  const quiz = await ctx.db.quiz.findFirst({
    where: { id: quizId, ...(scope ? { batchId: { in: scope } } : {}) },
    include: {
      questions: { orderBy: { position: "asc" }, include: { question: true } },
    },
  })
  if (!quiz) return null
  await closeOverdueAttempts(ctx, { quizId })
  const attempts = await ctx.db.quizAttempt.findMany({
    where: { quizId },
    orderBy: [{ startedAt: "asc" }],
    include: { answers: true, student: { select: { name: true } } },
  })
  const events = await ctx.db.attemptEvent.findMany({
    where: { attemptId: { in: attempts.map((a) => a.id) } },
    orderBy: { at: "desc" },
  })
  const bank = new Map(
    quiz.questions.map((x) => [x.questionId, questionFromDb(x.question)]),
  )
  const marksOf = (ids: string[]) =>
    ids.reduce((n, id) => n + (bank.get(id)?.marks ?? 0), 0)
  const submitted = attempts.filter((a) => a.submittedAt)
  const nameOf = new Map(attempts.map((a) => [a.id, a.student.name]))

  const written = submitted.flatMap((a) =>
    a.answers
      .filter((x) => {
        const q = bank.get(x.questionId)
        return q && isManual(q.type) && x.response !== null
      })
      .map((x) => ({
        attemptId: a.id,
        questionId: x.questionId,
        name: a.student.name,
        attemptNo: a.attemptNo,
        question: bank.get(x.questionId)!.text,
        answer: String(x.response),
        max: bank.get(x.questionId)!.marks,
        marks: x.marks !== null ? Number(x.marks) : undefined,
      })),
  )

  return {
    attempts: attempts.map((a) => ({
      id: a.id,
      name: a.student.name,
      attemptNo: a.attemptNo,
      started: at(a.startedAt),
      submitted: a.submittedAt ? at(a.submittedAt) : undefined,
      score: a.score !== null ? Number(a.score) : undefined,
      max: marksOf(a.questionIds),
      pendingManual: written.filter(
        (w) => w.attemptId === a.id && w.marks === undefined,
      ).length,
      tabSwitches: a.tabSwitches,
    })),
    items: [...bank.values()].map((q) => {
      const got = submitted.filter((a) => a.questionIds.includes(q.id))
      const answers = got
        .map((a) => a.answers.find((x) => x.questionId === q.id))
        .filter((x) => x && x.response !== null)
      const timed = answers.filter((x) => x!.seconds > 0)
      return {
        questionId: q.id,
        text: q.text,
        type: q.type,
        seen: got.length,
        answered: answers.length,
        correctPercent:
          isManual(q.type) || !got.length
            ? null
            : Math.round(
                (100 *
                  answers.filter((x) => Number(x!.marks ?? 0) >= q.marks)
                    .length) /
                  got.length,
              ),
        averageSeconds: timed.length
          ? Math.round(timed.reduce((n, x) => n + x!.seconds, 0) / timed.length)
          : null,
      }
    }),
    events: events.map((e) => ({
      id: e.id,
      name: nameOf.get(e.attemptId) ?? "Student",
      kind: e.kind === "TAB_SWITCH" ? "Left the tab" : "Left full screen",
      at: at(e.at),
    })),
    toMark: written.sort(
      (x, y) => Number(x.marks !== undefined) - Number(y.marks !== undefined),
    ),
  }
}
