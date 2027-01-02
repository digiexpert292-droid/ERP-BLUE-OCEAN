import "server-only"
import { adminDelete, canAdminDelete } from "@/server/actions/admin-delete"
import { z } from "zod"
import type {
  QuizStatus as DbQuizStatus,
  ReviewMode as DbReviewMode,
} from "@/generated/prisma/enums"
import {
  defaultQuizOptions,
  negativeFractions,
  reviewModes,
  type Question,
  type QuizOptions,
  type QuizStatus,
  type ReviewMode,
} from "@/lib/lms-rules"
import { campusClock, campusInstant } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo, requirePermission } from "@/server/guards/guards"
import {
  notifyQuizPublished,
  notifyQuizReviewed,
  notifyQuizSent,
} from "@/server/modules/comms/learning-notices"
import { syncGradeItem } from "./gradebook"
import { questionFromDb } from "./questions"
import { assertBatchWork, assessmentScope, mayDo } from "./scope"

// Quizzes for a batch, built from its course's question bank. A trainer's
// quiz waits for a coordinator or admin to approve it; theirs publish
// directly. Once students have started a quiz its questions are fixed.

const seated = { status: { not: "CANCELLED" as const } }

const statusFromDb: Record<DbQuizStatus, QuizStatus> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending approval",
  PUBLISHED: "Published",
  CLOSED: "Closed",
}

const reviewToDb = {
  "Answers and marks": "ANSWERS_AND_MARKS",
  "Marks only": "MARKS_ONLY",
  Nothing: "NOTHING",
} as const satisfies Record<ReviewMode, DbReviewMode>

const reviewFromDb: Record<DbReviewMode, ReviewMode> = {
  ANSWERS_AND_MARKS: "Answers and marks",
  MARKS_ONLY: "Marks only",
  NOTHING: "Nothing",
}

/** Quizzes open from the start of their first day to the end of their last. */
const OPEN_TIME = "00:00"
const CLOSE_TIME = "23:59"

/** Names of the staff members with these user ids. */
async function staffNames(
  db: Context["db"] | TenantTx,
  ids: (string | null)[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))]
  if (!wanted.length) return new Map()
  const rows = await db.user.findMany({
    where: { id: { in: wanted } },
    select: { id: true, name: true },
  })
  return new Map(rows.map((u) => [u.id, u.name]))
}

/** Batches the signed-in student holds a place on. */
async function studentBatchIds(ctx: Context): Promise<string[] | null> {
  if (ctx.viewer?.role !== "student") return null
  const rows = await ctx.db.enrolment.findMany({
    where: { ...seated, student: { userId: ctx.viewer.membershipId } },
    select: { batchId: true },
  })
  return rows.map((r) => r.batchId)
}

// ---------- Reads ----------

export type QuizRow = {
  id: string
  title: string
  batch: string
  questions: number
  marks: number
  timeLimit: number
  opens: string
  closes: string
  attempts: number
  status: QuizStatus
  createdBy: string
}

/**
 * Quizzes the viewer works with. Students only ever see published and closed
 * quizzes of their own batches.
 */
export async function listQuizzes(
  ctx: Context,
  filter: { batchId?: string } = {},
): Promise<QuizRow[]> {
  await requirePermission(ctx, "assessments", "view")
  const studentBatches = await studentBatchIds(ctx)
  const scope = studentBatches ?? (await assessmentScope(ctx))
  if (scope && !scope.length) return []
  const rows = await ctx.db.quiz.findMany({
    where: {
      ...(scope ? { batchId: { in: scope } } : {}),
      ...(filter.batchId ? { batchId: filter.batchId } : {}),
      ...(studentBatches ? { status: { in: ["PUBLISHED", "CLOSED"] } } : {}),
    },
    orderBy: { opensAt: "desc" },
    include: {
      batch: { select: { code: true } },
      questions: { select: { question: { select: { marks: true } } } },
      _count: {
        select: { attempts: { where: { submittedAt: { not: null } } } },
      },
    },
  })
  const names = await staffNames(
    ctx.db,
    rows.map((q) => q.createdById),
  )
  return rows.map((q) => ({
    id: q.id,
    title: q.title,
    batch: q.batch.code,
    questions: q.questions.length,
    marks: q.questions.reduce((n, x) => n + x.question.marks, 0),
    timeLimit: q.timeLimitMinutes,
    opens: campusClock(q.opensAt).date,
    closes: campusClock(q.closesAt).date,
    attempts: q._count.attempts,
    status: statusFromDb[q.status],
    createdBy: (q.createdById && names.get(q.createdById)) || "Staff",
  }))
}

/** The exam options saved for a quiz (defaults when none are). */
export async function optionsFor(
  db: Context["db"] | TenantTx,
  quizId: string,
): Promise<QuizOptions> {
  const [settings, pool, sections] = await Promise.all([
    db.quizSettings.findFirst({ where: { quizId } }),
    db.questionPool.findFirst({ where: { quizId }, select: { draw: true } }),
    db.quizSection.count({ where: { quizId } }),
  ])
  if (!settings && !pool && !sections) return defaultQuizOptions
  const negative = Number(settings?.negativeFraction ?? 0)
  return {
    draw: pool?.draw ?? null,
    sectionsByUnit: sections > 0,
    negative: negativeFractions.includes(negative as QuizOptions["negative"])
      ? (negative as QuizOptions["negative"])
      : 0,
    perQuestionSeconds: settings?.perQuestionSeconds ?? null,
    review: settings ? reviewFromDb[settings.reviewMode] : "Answers and marks",
    lockdown: settings?.lockdown ?? false,
  }
}

export type QuizDetail = {
  id: string
  batchId: string
  batchCode: string
  courseId: string
  title: string
  timeLimit: number
  maxAttempts: number
  opens: string
  closes: string
  shuffle: boolean
  resultsImmediate: boolean
  status: QuizStatus
  createdBy: string
  returnNote?: string
  options: QuizOptions
  questions: Question[]
  totalMarks: number
  accommodations: { studentId: string; name: string; extraMinutes: number }[]
  /** Every student on the batch, with the score that counts: their best. */
  roster: {
    studentId: string
    name: string
    attempts: number
    score?: number
    /** Marks of the questions that attempt drew. */
    max?: number
    tabSwitches: number
  }[]
  /** Students have started it, so its questions are fixed. */
  started: boolean
  canEdit: boolean
  /** Send a draft to the coordinator (trainers). */
  canSend: boolean
  /** Publish a draft, approve or return a waiting quiz (full access). */
  canApprove: boolean
  canClose: boolean
  /** An admin, while it is a draft. */
  canDelete: boolean
}

/** One quiz the viewer manages, or null. */
export async function getQuiz(
  ctx: Context,
  id: string,
): Promise<QuizDetail | null> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return null
  const q = await ctx.db.quiz.findFirst({
    where: { id, ...(scope ? { batchId: { in: scope } } : {}) },
    include: {
      batch: { select: { code: true, courseId: true } },
      questions: { orderBy: { position: "asc" }, include: { question: true } },
      attempts: {
        select: {
          studentId: true,
          submittedAt: true,
          score: true,
          tabSwitches: true,
          attemptNo: true,
          questionIds: true,
        },
        orderBy: { attemptNo: "asc" },
      },
    },
  })
  if (!q) return null
  const [options, extra, enrolled, names, full, publishes, admin] =
    await Promise.all([
      optionsFor(ctx.db, q.id),
      ctx.db.quizAccommodation.findMany({ where: { quizId: q.id } }),
      ctx.db.enrolment.findMany({
        where: { ...seated, batchId: q.batchId },
        select: { student: { select: { id: true, name: true } } },
        orderBy: { student: { name: "asc" } },
      }),
      staffNames(ctx.db, [q.createdById]),
      canDo(ctx, "assessments", "full"),
      mayDo(ctx, "quizzes.publish"),
      canAdminDelete(ctx, "assessments"),
    ])
  const studentName = new Map(
    enrolled.map((e) => [e.student.id, e.student.name]),
  )
  const questions = q.questions.map((x) => questionFromDb(x.question))
  const marksOf = new Map(questions.map((x) => [x.id, x.marks]))
  const status = statusFromDb[q.status]
  const roster = [...studentName].map(([studentId, name]) => {
    const mine = q.attempts.filter((a) => a.studentId === studentId)
    // The best attempt counts, as in the gradebook.
    const best = mine
      .filter((a) => a.submittedAt && a.score !== null)
      .map((a) => ({
        score: Number(a.score),
        max: a.questionIds.reduce((n, id) => n + (marksOf.get(id) ?? 0), 0),
      }))
      .reduce<{ score: number; max: number } | undefined>(
        (top, a) =>
          !top || a.score / (a.max || 1) > top.score / (top.max || 1) ? a : top,
        undefined,
      )
    return {
      studentId,
      name,
      attempts: mine.length,
      score: best?.score,
      max: best?.max,
      tabSwitches: mine.reduce((n, a) => n + a.tabSwitches, 0),
    }
  })
  return {
    id: q.id,
    batchId: q.batchId,
    batchCode: q.batch.code,
    courseId: q.batch.courseId,
    title: q.title,
    timeLimit: q.timeLimitMinutes,
    maxAttempts: q.maxAttempts,
    opens: campusClock(q.opensAt).date,
    closes: campusClock(q.closesAt).date,
    shuffle: q.shuffle,
    resultsImmediate: q.resultsImmediate,
    status,
    createdBy: (q.createdById && names.get(q.createdById)) || "Staff",
    returnNote: q.returnNote ?? undefined,
    options,
    questions,
    totalMarks: questions.reduce((n, x) => n + x.marks, 0),
    accommodations: extra.map((a) => ({
      studentId: a.studentId,
      name: studentName.get(a.studentId) ?? "Former student",
      extraMinutes: a.extraMinutes,
    })),
    roster,
    started: q.attempts.length > 0,
    canEdit: full
      ? status !== "Closed"
      : publishes && (status === "Draft" || status === "Pending approval"),
    canSend: !full && publishes && status === "Draft",
    canApprove: full && (status === "Draft" || status === "Pending approval"),
    canClose: (full || publishes) && status === "Published",
    canDelete: admin && status === "Draft",
  }
}

export type QuizBatch = {
  id: string
  code: string
  courseId: string
  units: string[]
  students: { id: string; name: string }[]
}

/** Batches the viewer sets quizzes for, with units and students (extra time). */
export async function quizBatches(ctx: Context): Promise<QuizBatch[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return []
  const rows = await ctx.db.batch.findMany({
    where: {
      status: { not: "COMPLETED" },
      ...(scope ? { id: { in: scope } } : {}),
    },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      courseId: true,
      course: { select: { units: true } },
      enrolments: {
        where: seated,
        select: { student: { select: { id: true, name: true } } },
      },
    },
  })
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    courseId: b.courseId,
    units: b.course.units as string[],
    students: b.enrolments
      .map((e) => e.student)
      .sort((x, y) => x.name.localeCompare(y.name)),
  }))
}

export type ApprovalQuiz = {
  id: string
  title: string
  batch: string
  by: string
  date: string
  questions: number
  opens: string
}

/** Trainer quizzes waiting for approval (full access only). */
export async function approvalItems(ctx: Context): Promise<ApprovalQuiz[]> {
  if (!(await canDo(ctx, "assessments", "full"))) return []
  const rows = await ctx.db.quiz.findMany({
    where: { status: "PENDING_APPROVAL" },
    orderBy: { createdAt: "asc" },
    include: {
      batch: { select: { code: true } },
      _count: { select: { questions: true } },
    },
  })
  const names = await staffNames(
    ctx.db,
    rows.map((q) => q.createdById),
  )
  return rows.map((q) => ({
    id: q.id,
    title: q.title,
    batch: q.batch.code,
    by: (q.createdById && names.get(q.createdById)) || "Staff",
    date: campusClock(q.createdAt).date,
    questions: q._count.questions,
    opens: campusClock(q.opensAt).date,
  }))
}

// ---------- Saves ----------

const optionsSchema = z.object({
  draw: z.number().int().min(1).max(200).nullable(),
  sectionsByUnit: z.boolean(),
  negative: z.union(negativeFractions.map((n) => z.literal(n))),
  perQuestionSeconds: z
    .number()
    .int()
    .min(10, "Give at least 10 seconds per question.")
    .max(3600, "Give at most 3600 seconds per question.")
    .nullable(),
  review: z.enum(reviewModes as [ReviewMode, ...ReviewMode[]]),
  lockdown: z.boolean(),
})

export const quizSchema = z.object({
  id: z.string().optional(),
  batchId: z.string().min(1, "Pick a batch."),
  title: z
    .string()
    .trim()
    .min(3, "Enter a title of at least 3 letters.")
    .max(200),
  timeLimit: z
    .number()
    .int()
    .min(1, "Set a time limit.")
    .max(300, "Set a time limit of at most 300 minutes."),
  maxAttempts: z
    .number()
    .int()
    .min(1, "Allow at least 1 attempt.")
    .max(10, "Allow at most 10 attempts."),
  opens: z.iso.date("Pick the opening date."),
  closes: z.iso.date("Pick the closing date."),
  shuffle: z.boolean(),
  resultsImmediate: z.boolean(),
  questionIds: z.array(z.string().min(1)).max(200),
  options: optionsSchema,
  accommodations: z
    .array(
      z.object({
        studentId: z.string().min(1),
        extraMinutes: z
          .number()
          .int()
          .min(1)
          .max(240, "Give at most 240 extra minutes."),
      }),
    )
    .max(200)
    .default([]),
  /** "submit": publish (full access) or send for approval (trainers). */
  intent: z.enum(["draft", "submit"]),
})

type QuizInput = z.infer<typeof quizSchema>

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i])

/** Throws unless every student is on the quiz's batch. */
async function assertOnBatch(
  tx: TenantTx,
  batchId: string,
  studentIds: string[],
): Promise<void> {
  if (!studentIds.length) return
  const found = await tx.enrolment.count({
    where: { ...seated, batchId, studentId: { in: [...new Set(studentIds)] } },
  })
  if (found !== new Set(studentIds).size)
    throw new ActionError("Extra time can only go to students on this batch.")
}

/** Saves the exam options, pools and sections of a quiz. */
async function writeOptions(
  tx: TenantTx,
  ctx: Context,
  quizId: string,
  input: QuizInput,
  units: string[],
): Promise<void> {
  const o = input.options
  const settings = {
    negativeFraction: o.negative,
    perQuestionSeconds: o.perQuestionSeconds,
    reviewMode: reviewToDb[o.review],
    lockdown: o.lockdown,
  }
  const existing = await tx.quizSettings.findFirst({ where: { quizId } })
  if (existing)
    await tx.quizSettings.update({ where: { id: existing.id }, data: settings })
  else
    await tx.quizSettings.create({
      data: { ...settings, quizId, tenantId: ctx.tenantId },
    })

  await tx.questionPool.deleteMany({ where: { quizId } })
  if (o.draw && o.draw < input.questionIds.length)
    await tx.questionPool.create({
      data: {
        tenantId: ctx.tenantId,
        quizId,
        name: "Chosen questions",
        draw: o.draw,
        items: {
          create: input.questionIds.map((questionId) => ({ questionId })),
        },
      },
    })

  await tx.quizSection.deleteMany({ where: { quizId } })
  if (o.sectionsByUnit && units.length)
    await tx.quizSection.createMany({
      data: units.map((title, sortOrder) => ({
        tenantId: ctx.tenantId,
        quizId,
        title,
        sortOrder,
      })),
    })

  await tx.quizAccommodation.deleteMany({ where: { quizId } })
  if (input.accommodations.length)
    await tx.quizAccommodation.createMany({
      data: input.accommodations.map((a) => ({
        tenantId: ctx.tenantId,
        quizId,
        studentId: a.studentId,
        extraMinutes: a.extraMinutes,
      })),
    })
}

/**
 * Creates or edits a quiz. "Save draft" keeps it a draft; "submit" publishes
 * it (full access) or sends it for approval (trainers). Trainers edit only
 * drafts and quizzes waiting for approval.
 */
export async function saveQuizFor(ctx: Context, raw: unknown) {
  /** The status before this save (a new quiz starts as a draft). */
  let before = "DRAFT" as DbQuizStatus
  const result = await runAction(
    ctx,
    {
      input: quizSchema,
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (
        input,
        r: { id: string; created: boolean; status: QuizStatus },
      ) => ({
        action: r.created ? "create" : "update",
        module: "assessments",
        recordType: "quiz",
        recordId: r.id,
        summary: `${r.created ? "Created" : "Edited"} quiz “${input.title}” (${r.status.toLowerCase()})`,
      }),
    },
    async ({ tx }, input) => {
      await assertBatchWork(ctx, input.batchId, "quizzes.publish")
      const full = await canDo(ctx, "assessments", "full")
      if (input.closes < input.opens)
        throw new ActionError("The quiz must close after it opens.", {
          closes: ["The quiz must close after it opens."],
        })
      const ids = input.questionIds
      if (new Set(ids).size !== ids.length)
        throw new ActionError("A question is picked twice.")
      if (input.intent === "submit" && !ids.length)
        throw new ActionError("Pick at least one question.")
      if (input.options.draw && input.options.draw > ids.length)
        throw new ActionError(
          `Only ${ids.length} questions are chosen; students cannot get ${input.options.draw}.`,
        )

      const batch = await tx.batch.findFirst({
        where: { id: input.batchId },
        select: { courseId: true },
      })
      if (!batch) throw new ActionError("This batch no longer exists.")
      // A question archived after it was put on this quiz stays on it.
      const bank = await tx.question.findMany({
        where: {
          id: { in: ids },
          courseId: batch.courseId,
          OR: [
            { archivedAt: null },
            ...(input.id ? [{ quizzes: { some: { quizId: input.id } } }] : []),
          ],
        },
        select: { id: true, unit: true },
      })
      if (bank.length !== ids.length)
        throw new ActionError("Some questions are not in this course's bank.")
      await assertOnBatch(
        tx,
        input.batchId,
        input.accommodations.map((a) => a.studentId),
      )
      const units = [
        ...new Set(ids.map((id) => bank.find((q) => q.id === id)!.unit)),
      ]

      const status: DbQuizStatus =
        input.intent === "draft"
          ? "DRAFT"
          : full
            ? "PUBLISHED"
            : "PENDING_APPROVAL"
      const data = {
        title: input.title,
        timeLimitMinutes: input.timeLimit,
        maxAttempts: input.maxAttempts,
        opensAt: campusInstant(input.opens, OPEN_TIME),
        closesAt: campusInstant(input.closes, CLOSE_TIME),
        shuffle: input.shuffle,
        resultsImmediate: input.resultsImmediate,
        status,
        returnNote: null,
        ...(status === "PUBLISHED"
          ? { approvedById: ctx.viewer!.membershipId, approvedAt: new Date() }
          : {}),
      }

      let quizId: string
      let created = false
      if (input.id) {
        const current = await tx.quiz.findFirst({
          where: { id: input.id },
          include: {
            questions: {
              orderBy: { position: "asc" },
              select: { questionId: true },
            },
            _count: { select: { attempts: true } },
          },
        })
        if (!current) throw new ActionError("This quiz no longer exists.")
        before = current.status
        if (current.batchId !== input.batchId)
          throw new ActionError("A quiz stays on its batch.")
        if (current.status === "CLOSED")
          throw new ActionError("A closed quiz cannot be edited.")
        assertNotOver(current.status, status, data.closesAt)
        if (!full && !["DRAFT", "PENDING_APPROVAL"].includes(current.status))
          throw new ActionError(
            "This quiz is published; ask a coordinator to change it.",
          )
        const started = current._count.attempts > 0
        const questionsChanged = !sameList(
          current.questions.map((q) => q.questionId),
          ids,
        )
        if (started && questionsChanged)
          throw new ActionError(
            "Students have started this quiz; its questions cannot change.",
          )
        if (started && status === "DRAFT")
          throw new ActionError(
            "Students have started this quiz; it cannot go back to a draft.",
          )
        await tx.quiz.update({ where: { id: current.id }, data })
        if (questionsChanged) {
          await tx.quizQuestion.deleteMany({ where: { quizId: current.id } })
          await tx.quizQuestion.createMany({
            data: ids.map((questionId, i) => ({
              tenantId: ctx.tenantId,
              quizId: current.id,
              questionId,
              position: i + 1,
            })),
          })
        }
        quizId = current.id
      } else {
        assertNotOver("DRAFT", status, data.closesAt)
        const quiz = await tx.quiz.create({
          data: {
            ...data,
            tenantId: ctx.tenantId,
            batchId: input.batchId,
            createdById: ctx.viewer!.membershipId,
            questions: {
              create: ids.map((questionId, i) => ({
                tenantId: ctx.tenantId,
                questionId,
                position: i + 1,
              })),
            },
          },
        })
        quizId = quiz.id
        created = true
      }
      await writeOptions(tx, ctx, quizId, input, units)
      await syncGradeItem(tx, { kind: "QUIZ", sourceId: quizId })
      return { id: quizId, created, status: statusFromDb[status] }
    },
    raw,
  )
  if (result.ok) {
    const { id, status } = result.data
    if (status === "Published" && before !== "PUBLISHED") {
      await notifyQuizPublished(ctx, id)
      if (before === "PENDING_APPROVAL") await notifyQuizReviewed(ctx, id)
    }
    if (status === "Pending approval" && before !== "PENDING_APPROVAL")
      await notifyQuizSent(ctx, id)
  }
  return result
}

/** A quiz whose last day has passed cannot be published or sent for approval. */
function assertNotOver(from: DbQuizStatus, to: DbQuizStatus, closesAt: Date) {
  if (
    (to === "PUBLISHED" || to === "PENDING_APPROVAL") &&
    from !== "PUBLISHED" &&
    closesAt <= new Date()
  )
    throw new ActionError(
      "The closing date has passed. Choose a later date first.",
      { closes: ["Choose a closing date that has not passed."] },
    )
}

type Transition = {
  /** Statuses the quiz may be in. */
  from: DbQuizStatus[]
  to: DbQuizStatus
  /** Who may do it. */
  who: "full" | "batch"
  verb: string
}

type Moved = { id: string; title: string; before: DbQuizStatus }

/** Moves a quiz from one status to another, checking who may. */
async function transition(
  tx: TenantTx,
  ctx: Context,
  id: string,
  t: Transition,
  extra: { returnNote?: string } = {},
): Promise<Moved> {
  const q = await tx.quiz.findFirst({
    where: { id },
    include: { _count: { select: { questions: true } } },
  })
  if (!q) throw new ActionError("This quiz no longer exists.")
  if (t.who === "full") await requirePermission(ctx, "assessments", "full")
  else await assertBatchWork(ctx, q.batchId, "quizzes.publish")
  if (!t.from.includes(q.status))
    throw new ActionError(
      `A ${statusFromDb[q.status].toLowerCase()} quiz cannot be ${t.verb}.`,
    )
  if (t.to !== "DRAFT" && t.to !== "CLOSED" && !q._count.questions)
    throw new ActionError("Pick at least one question first.")
  assertNotOver(q.status, t.to, q.closesAt)
  await tx.quiz.update({
    where: { id },
    data: {
      status: t.to,
      ...(t.to === "PUBLISHED"
        ? { approvedById: ctx.viewer!.membershipId, approvedAt: new Date() }
        : {}),
      ...(t.to === "PENDING_APPROVAL" ? { returnNote: null } : {}),
      ...extra,
    },
  })
  await syncGradeItem(tx, { kind: "QUIZ", sourceId: id })
  return { id, title: q.title, before: q.status }
}

const statusAction = (
  t: Transition,
  summary: (title: string) => string,
  /** Who to tell once it is saved. */
  tell?: (ctx: Context, id: string, before: DbQuizStatus) => Promise<unknown>,
) =>
  async function (ctx: Context, raw: unknown) {
    const result = await runAction(
      ctx,
      {
        input: z.object({ id: z.string().min(1) }),
        module: "assessments",
        permission: { module: "assessments", level: "view" },
        audit: (input, r: Moved) => ({
          action: "update",
          module: "assessments",
          recordType: "quiz",
          recordId: input.id,
          summary: summary(r.title),
        }),
      },
      ({ tx }, input) => transition(tx, ctx, input.id, t),
      raw,
    )
    if (result.ok) await tell?.(ctx, result.data.id, result.data.before)
    return result
  }

/** A trainer sends a draft quiz to the coordinator. */
export const submitForApprovalFor = statusAction(
  {
    from: ["DRAFT"],
    to: "PENDING_APPROVAL",
    who: "batch",
    verb: "sent for approval",
  },
  (title) => `Sent quiz “${title}” for approval`,
  notifyQuizSent,
)

/** A coordinator or admin publishes a draft or a waiting quiz. */
export const approveQuizFor = statusAction(
  {
    from: ["DRAFT", "PENDING_APPROVAL"],
    to: "PUBLISHED",
    who: "full",
    verb: "approved",
  },
  (title) => `Approved and published quiz “${title}”`,
  async (ctx, id, before) => {
    await notifyQuizPublished(ctx, id)
    if (before === "PENDING_APPROVAL") await notifyQuizReviewed(ctx, id)
  },
)

/** Stops new attempts on a published quiz. */
export const closeQuizFor = statusAction(
  { from: ["PUBLISHED"], to: "CLOSED", who: "batch", verb: "closed" },
  (title) => `Closed quiz “${title}”`,
)

/** A coordinator sends a waiting quiz back to its trainer with a note. */
export async function returnQuizFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        note: z.string().trim().min(5, "Say what needs to change.").max(2000),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "full" },
      audit: (input, r: Moved) => ({
        action: "update",
        module: "assessments",
        recordType: "quiz",
        recordId: input.id,
        summary: `Returned quiz “${r.title}” to its trainer`,
      }),
    },
    ({ tx }, input) =>
      transition(
        tx,
        ctx,
        input.id,
        {
          from: ["PENDING_APPROVAL"],
          to: "DRAFT",
          who: "full",
          verb: "returned",
        },
        { returnNote: input.note },
      ),
    raw,
  )
  if (result.ok) await notifyQuizReviewed(ctx, result.data.id)
  return result
}

/** Gives one student extra minutes on a quiz (0 removes them). */
export function setAccommodationFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        quizId: z.string().min(1),
        studentId: z.string().min(1),
        extraMinutes: z.number().int().min(0).max(240),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "assessments",
        recordType: "quiz",
        recordId: input.quizId,
        summary: input.extraMinutes
          ? `Gave a student ${input.extraMinutes} extra minutes on “${r.title}”`
          : `Removed a student's extra time on “${r.title}”`,
      }),
    },
    async ({ tx }, input) => {
      const q = await tx.quiz.findFirst({ where: { id: input.quizId } })
      if (!q) throw new ActionError("This quiz no longer exists.")
      await assertBatchWork(ctx, q.batchId, "quizzes.publish")
      if (q.status === "CLOSED") throw new ActionError("This quiz is closed.")
      await assertOnBatch(tx, q.batchId, [input.studentId])
      const key = { quizId: q.id, studentId: input.studentId }
      await tx.quizAccommodation.deleteMany({ where: key })
      if (input.extraMinutes)
        await tx.quizAccommodation.create({
          data: {
            ...key,
            tenantId: ctx.tenantId,
            extraMinutes: input.extraMinutes,
          },
        })
      return { title: q.title }
    },
    raw,
  )
}

/** Deletes a draft quiz; its questions stay in the bank. */
export const deleteQuizFor = adminDelete(
  {
    module: "assessments",
    permission: "assessments",
    recordType: "quiz",
    what: "Quiz",
  },
  async ({ tx }, id) => {
    const found = await tx.quiz.findFirst({
      where: { id },
      select: {
        title: true,
        status: true,
        _count: { select: { attempts: true } },
      },
    })
    if (!found) throw new ActionError("This quiz no longer exists.")
    if (found.status !== "DRAFT" || found._count.attempts)
      throw new ActionError(
        "Only a draft quiz can be deleted. Close or return this one instead.",
      )
    await tx.quiz.delete({ where: { id } })
    // The quiz's options hold its id without a database link.
    await tx.quizSettings.deleteMany({ where: { quizId: id } })
    await tx.quizSection.deleteMany({ where: { quizId: id } })
    await tx.questionPool.deleteMany({ where: { quizId: id } })
    await tx.quizAccommodation.deleteMany({ where: { quizId: id } })
    await syncGradeItem(tx, { kind: "QUIZ", sourceId: id })
    return found.title
  },
)
