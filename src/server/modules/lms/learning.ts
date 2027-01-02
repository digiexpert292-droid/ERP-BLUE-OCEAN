import "server-only"
import { z } from "zod"
import { lessonLock, type CourseMaterial, type Lesson } from "@/lib/lms-rules"
import { campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, requirePermission } from "@/server/guards/guards"
import {
  notifyQuestionAnswered,
  notifyQuestionAsked,
} from "@/server/modules/comms/learning-notices"
import { passMark } from "@/lib/exam-rules"
import { lessonsFor, materialsFor } from "./content"
import { assertEditsCourse, contentScope } from "./scope"

// The student's side of a course: what they can open, what they finished,
// time spent, their private notes and questions to the trainer. Everything
// is worked out from the signed-in student, never from ids a page sends.

const seated = { status: { not: "CANCELLED" as const } }
/** Time added per call at most, so one request cannot claim an hour. */
const MAX_SECONDS_PER_CALL = 300

/** The signed-in student's record, or null for anyone else. */
async function ownStudent(
  db: Context["db"] | TenantTx,
  ctx: Context,
): Promise<{ id: string; name: string } | null> {
  if (ctx.viewer?.role !== "student") return null
  return db.student.findFirst({
    where: { userId: ctx.viewer.membershipId },
    select: { id: true, name: true },
  })
}

async function studentOrThrow(tx: TenantTx, ctx: Context) {
  const student = await ownStudent(tx, ctx)
  if (!student) throw new AccessError("FORBIDDEN")
  return student
}

/** Whether the student holds a place (not cancelled) on a batch of the course. */
async function isEnrolled(
  db: Context["db"] | TenantTx,
  studentId: string,
  courseId: string,
): Promise<boolean> {
  return !!(await db.enrolment.findFirst({
    where: { ...seated, studentId, batch: { courseId } },
    select: { id: true },
  }))
}

/** Published lessons only; prerequisites that are not published are ignored. */
async function publishedLessons(
  db: Context["db"] | TenantTx,
  courseId: string,
): Promise<Lesson[]> {
  const lessons = await lessonsFor(db, [courseId], { publishedOnly: true })
  const ids = new Set(lessons.map((l) => l.id))
  return lessons.map((l) => ({
    ...l,
    prerequisiteIds: l.prerequisiteIds?.filter((id) => ids.has(id)),
  }))
}

async function doneIds(
  db: Context["db"] | TenantTx,
  studentId: string,
  lessonIds: string[],
): Promise<Set<string>> {
  const rows = await db.lessonProgress.findMany({
    where: { studentId, lessonId: { in: lessonIds } },
    select: { lessonId: true },
  })
  return new Set(rows.map((r) => r.lessonId))
}

/** The quiz a student must pass to finish a lesson. */
export type LessonQuiz = {
  titles: string[]
  passPercent: number
  /** Their best share so far, null before a submitted attempt. */
  best: number | null
  passed: boolean
}

/**
 * For each "Quiz passed" lesson, its quizzes on the student's own batches.
 * A lesson whose quizzes are all on other batches (or deleted) is left out:
 * its rule cannot be met, so it does not hold the student back.
 */
async function lessonQuizzes(
  db: Context["db"] | TenantTx,
  studentId: string,
  lessons: Lesson[],
): Promise<Map<string, LessonQuiz>> {
  const ruled = lessons.filter(
    (l) => l.completeWhen === "Quiz passed" && l.quizIds?.length,
  )
  if (!ruled.length) return new Map()
  const quizzes = await db.quiz.findMany({
    where: {
      id: { in: ruled.flatMap((l) => l.quizIds!) },
      batch: { enrolments: { some: { ...seated, studentId } } },
    },
    select: {
      id: true,
      title: true,
      questions: {
        select: { question: { select: { id: true, marks: true } } },
      },
      attempts: {
        where: { studentId, submittedAt: { not: null } },
        select: { score: true, questionIds: true },
      },
    },
  })
  const passPercent = passMark()
  const share = new Map(
    quizzes.map((q) => {
      const marksOf = new Map(
        q.questions.map((x) => [x.question.id, x.question.marks]),
      )
      const shares = q.attempts.map((a) => {
        const max = a.questionIds.reduce(
          (n, id) => n + (marksOf.get(id) ?? 0),
          0,
        )
        return max ? (Number(a.score ?? 0) / max) * 100 : 0
      })
      return [q.id, shares.length ? Math.max(...shares) : null] as const
    }),
  )
  const out = new Map<string, LessonQuiz>()
  for (const l of ruled) {
    const mine = quizzes.filter((q) => l.quizIds!.includes(q.id))
    if (!mine.length) continue
    const done = mine.flatMap((q) => share.get(q.id) ?? [])
    const best = done.length ? Math.max(...done) : null
    out.set(l.id, {
      titles: mine.map((q) => q.title),
      passPercent,
      best: best === null ? null : Math.floor(best),
      passed: best !== null && best >= passPercent,
    })
  }
  return out
}

export type MyCourse = {
  id: string
  name: string
  level: number
  batchCode: string
  trainers: string[]
  modules: number
  lessons: number
  done: number
  percent: number
}

/** The signed-in student's courses with their progress. */
export async function myCourses(ctx: Context): Promise<MyCourse[]> {
  await requirePermission(ctx, "lessons", "view")
  const student = await ownStudent(ctx.db, ctx)
  if (!student) return []
  const enrolments = await ctx.db.enrolment.findMany({
    where: { ...seated, studentId: student.id },
    orderBy: { enrolledOn: "desc" },
    select: {
      batch: {
        select: {
          code: true,
          course: {
            select: {
              id: true,
              name: true,
              units: true,
              programme: { select: { level: true } },
            },
          },
          trainers: {
            orderBy: { isMain: "desc" },
            select: { trainer: { select: { name: true } } },
          },
        },
      },
    },
  })
  const seen = new Set<string>()
  const out: MyCourse[] = []
  for (const { batch } of enrolments) {
    const course = batch.course
    if (seen.has(course.id)) continue
    seen.add(course.id)
    const lessons = await publishedLessons(ctx.db, course.id)
    const done = await doneIds(
      ctx.db,
      student.id,
      lessons.map((l) => l.id),
    )
    out.push({
      id: course.id,
      name: course.name,
      level: course.programme.level,
      batchCode: batch.code,
      trainers: batch.trainers.map((t) => t.trainer.name),
      modules: (course.units as string[]).length,
      lessons: lessons.length,
      done: done.size,
      percent: lessons.length
        ? Math.round((done.size / lessons.length) * 100)
        : 0,
    })
  }
  return out
}

export type LessonNoteRow = { id: string; body: string; at?: string }
export type LessonQuestionRow = {
  id: string
  by: string
  mine: boolean
  body: string
  answer?: string
  answeredBy?: string
}

export type StudentCourse = {
  course: { id: string; name: string; units: string[] }
  lessons: Lesson[]
  done: string[]
  /** Seconds spent per lesson. */
  seconds: Record<string, number>
  /** Quiz that finishes a lesson, for lessons with that rule. */
  quizzes: Record<string, LessonQuiz>
  notes: Record<string, LessonNoteRow[]>
  questions: Record<string, LessonQuestionRow[]>
  materials: CourseMaterial[]
}

const clock = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`

/** One course as the signed-in student sees it, or null when not enrolled. */
export async function courseForStudent(
  ctx: Context,
  courseId: string,
): Promise<StudentCourse | null> {
  await requirePermission(ctx, "lessons", "view")
  const student = await ownStudent(ctx.db, ctx)
  if (!student || !(await isEnrolled(ctx.db, student.id, courseId))) return null
  const course = await ctx.db.course.findFirst({
    where: { id: courseId },
    select: { id: true, name: true, units: true },
  })
  if (!course) return null

  const lessons = await publishedLessons(ctx.db, courseId)
  const ids = lessons.map((l) => l.id)
  const [done, views, notes, questions, materials, quizzes] = await Promise.all(
    [
      doneIds(ctx.db, student.id, ids),
      ctx.db.lessonView.findMany({
        where: { studentId: student.id, lessonId: { in: ids } },
        select: { lessonId: true, seconds: true },
      }),
      ctx.db.learnerNote.findMany({
        where: { studentId: student.id, lessonId: { in: ids } },
        orderBy: { createdAt: "asc" },
      }),
      ctx.db.lessonQuestion.findMany({
        where: { lessonId: { in: ids } },
        orderBy: { createdAt: "asc" },
      }),
      materialsFor(ctx.db, [courseId]),
      lessonQuizzes(ctx.db, student.id, lessons),
    ],
  )
  const names = await peopleNames(ctx, questions)

  const group = <T, R>(rows: T[], key: (r: T) => string, map: (r: T) => R) => {
    const out: Record<string, R[]> = {}
    for (const r of rows) (out[key(r)] ??= []).push(map(r))
    return out
  }

  return {
    course: { ...course, units: course.units as string[] },
    lessons,
    done: [...done],
    seconds: Object.fromEntries(views.map((v) => [v.lessonId, v.seconds])),
    quizzes: Object.fromEntries(quizzes),
    notes: group(
      notes,
      (n) => n.lessonId,
      (n) => ({
        id: n.id,
        body: n.body,
        at: n.atSeconds == null ? undefined : clock(n.atSeconds),
      }),
    ),
    questions: group(
      questions,
      (q) => q.lessonId,
      (q) => ({
        id: q.id,
        by: names.students.get(q.studentId) ?? "A student",
        mine: q.studentId === student.id,
        body: q.body,
        answer: q.answer ?? undefined,
        answeredBy: q.answeredBy
          ? (names.users.get(q.answeredBy) ?? "Trainer")
          : undefined,
      }),
    ),
    materials,
  }
}

async function peopleNames(
  ctx: Context,
  questions: { studentId: string; answeredBy: string | null }[],
) {
  const [students, users] = await Promise.all([
    ctx.db.student.findMany({
      where: { id: { in: [...new Set(questions.map((q) => q.studentId))] } },
      select: { id: true, name: true },
    }),
    ctx.db.user.findMany({
      where: {
        id: {
          in: [
            ...new Set(
              questions.flatMap((q) => (q.answeredBy ? [q.answeredBy] : [])),
            ),
          ],
        },
      },
      select: { id: true, name: true },
    }),
  ])
  return {
    students: new Map(students.map((s) => [s.id, s.name])),
    users: new Map(users.map((u) => [u.id, u.name])),
  }
}

// ---------- Student saves ----------

const write = {
  module: "lms" as const,
  permission: { module: "lessons" as const, level: "view" as const },
}

/**
 * The lesson when the signed-in student may work on it now: published, on a
 * course they are enrolled in, and (unless `allowLocked`) not locked.
 */
async function openLesson(
  tx: TenantTx,
  ctx: Context,
  lessonId: string,
  options: { allowLocked?: boolean } = {},
) {
  const student = await studentOrThrow(tx, ctx)
  const row = await tx.lesson.findFirst({
    where: { id: lessonId, published: true },
    select: { courseId: true },
  })
  if (!row || !(await isEnrolled(tx, student.id, row.courseId)))
    throw new ActionError("This lesson is not open to you.")
  const lessons = await publishedLessons(tx, row.courseId)
  const lesson = lessons.find((l) => l.id === lessonId)!
  const done = await doneIds(
    tx,
    student.id,
    lessons.map((l) => l.id),
  )
  if (!options.allowLocked) {
    const lock = lessonLock(lesson, lessons, done, campusToday())
    if (lock.locked)
      throw new ActionError(lock.reason ?? "This lesson is locked.")
  }
  return { student, lesson, done }
}

export function recordViewFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        lessonId: z.string().min(1),
        seconds: z.number().int().min(1).max(3600),
        position: z.number().int().min(0).max(86_400).default(0),
      }),
      ...write,
    },
    async ({ tx }, input) => {
      const { student, lesson } = await openLesson(tx, ctx, input.lessonId)
      const add = Math.min(input.seconds, MAX_SECONDS_PER_CALL)
      const view = await tx.lessonView.upsert({
        where: {
          studentId_lessonId: { studentId: student.id, lessonId: lesson.id },
        },
        create: {
          tenantId: ctx.tenantId,
          studentId: student.id,
          lessonId: lesson.id,
          seconds: add,
          lastPosition: input.position,
        },
        update: {
          seconds: { increment: add },
          lastPosition: input.position,
        },
      })
      return { seconds: view.seconds }
    },
    raw,
  )
}

export function setLessonDoneFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ lessonId: z.string().min(1), done: z.boolean() }),
      ...write,
    },
    async ({ tx }, input) => {
      const { student, lesson } = await openLesson(tx, ctx, input.lessonId, {
        allowLocked: !input.done,
      })
      const key = {
        lessonId_studentId: { lessonId: lesson.id, studentId: student.id },
      }
      if (!input.done) {
        await tx.lessonProgress.deleteMany({
          where: { lessonId: lesson.id, studentId: student.id },
        })
        return { done: false }
      }
      if (lesson.completeWhen === "Time spent" && lesson.minutes) {
        const view = await tx.lessonView.findFirst({
          where: { studentId: student.id, lessonId: lesson.id },
          select: { seconds: true },
        })
        const spent = Math.floor((view?.seconds ?? 0) / 60)
        if (spent < lesson.minutes)
          throw new ActionError(
            `Spend ${lesson.minutes} minutes on this lesson first (${spent} so far).`,
          )
      }
      const quiz = (await lessonQuizzes(tx, student.id, [lesson])).get(
        lesson.id,
      )
      if (quiz && !quiz.passed)
        throw new ActionError(
          `Pass the quiz “${quiz.titles.join("” or “")}” with ${quiz.passPercent}% or more first${
            quiz.best === null ? "" : ` (your best is ${quiz.best}%)`
          }.`,
        )
      await tx.lessonProgress.upsert({
        where: key,
        create: {
          tenantId: ctx.tenantId,
          lessonId: lesson.id,
          studentId: student.id,
        },
        update: {},
      })
      return { done: true }
    },
    raw,
  )
}

export function saveNoteFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        lessonId: z.string().min(1),
        body: z.string().trim().min(1, "Write the note.").max(2000),
      }),
      ...write,
    },
    async ({ tx }, input) => {
      const { student, lesson } = await openLesson(tx, ctx, input.lessonId)
      const note = await tx.learnerNote.create({
        data: {
          tenantId: ctx.tenantId,
          studentId: student.id,
          lessonId: lesson.id,
          body: input.body,
        },
      })
      return { id: note.id }
    },
    raw,
  )
}

export function deleteNoteFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    { input: z.object({ id: z.string().min(1) }), ...write },
    async ({ tx }, input) => {
      const student = await studentOrThrow(tx, ctx)
      const { count } = await tx.learnerNote.deleteMany({
        where: { id: input.id, studentId: student.id },
      })
      if (!count) throw new ActionError("This note was already deleted.")
      return { deleted: true }
    },
    raw,
  )
}

export async function askQuestionFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        lessonId: z.string().min(1),
        body: z
          .string()
          .trim()
          .min(5, "Write your question in a few words.")
          .max(2000),
      }),
      ...write,
      audit: (input, r: { id: string }) => ({
        action: "create",
        module: "lessons",
        recordType: "lesson_question",
        recordId: r.id,
        summary: "Asked a question about a lesson",
      }),
    },
    async ({ tx }, input) => {
      const { student, lesson } = await openLesson(tx, ctx, input.lessonId, {
        allowLocked: true,
      })
      const q = await tx.lessonQuestion.create({
        data: {
          tenantId: ctx.tenantId,
          lessonId: lesson.id,
          studentId: student.id,
          body: input.body,
        },
      })
      return { id: q.id }
    },
    raw,
  )
  if (result.ok) await notifyQuestionAsked(ctx, result.data.id)
  return result
}

// ---------- Trainer side ----------

export type QuestionToAnswer = {
  id: string
  courseId: string
  lesson: string
  student: string
  body: string
  answer?: string
  askedOn: string
}

/** Questions on the lessons of the courses the viewer manages, newest first. */
export async function lessonQuestionsFor(
  ctx: Context,
): Promise<QuestionToAnswer[]> {
  await requirePermission(ctx, "lessons", "view")
  const scope = await contentScope(ctx)
  if (scope && !scope.length) return []
  const rows = await ctx.db.lessonQuestion.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  const lessons = await ctx.db.lesson.findMany({
    where: {
      id: { in: [...new Set(rows.map((r) => r.lessonId))] },
      ...(scope ? { courseId: { in: scope } } : {}),
    },
    select: { id: true, title: true, courseId: true },
  })
  const lessonOf = new Map(lessons.map((l) => [l.id, l]))
  const names = await peopleNames(ctx, rows)
  return rows.flatMap((q) => {
    const lesson = lessonOf.get(q.lessonId)
    if (!lesson) return []
    return [
      {
        id: q.id,
        courseId: lesson.courseId,
        lesson: lesson.title,
        student: names.students.get(q.studentId) ?? "A student",
        body: q.body,
        answer: q.answer ?? undefined,
        askedOn: q.createdAt.toISOString().slice(0, 10),
      },
    ]
  })
}

export async function answerQuestionFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        answer: z.string().trim().min(2, "Write the answer.").max(4000),
      }),
      ...write,
      audit: (input) => ({
        action: "update",
        module: "lessons",
        recordType: "lesson_question",
        recordId: input.id,
        summary: "Answered a student's question on a lesson",
      }),
    },
    async ({ tx }, input) => {
      const q = await tx.lessonQuestion.findFirst({ where: { id: input.id } })
      if (!q) throw new ActionError("This question no longer exists.")
      const lesson = await tx.lesson.findFirst({
        where: { id: q.lessonId },
        select: { courseId: true },
      })
      if (!lesson) throw new ActionError("This lesson no longer exists.")
      await assertEditsCourse(ctx, lesson.courseId)
      await tx.lessonQuestion.update({
        where: { id: q.id },
        data: {
          answer: input.answer,
          answeredBy: ctx.viewer!.membershipId,
          answeredAt: new Date(),
        },
      })
      return { id: q.id, answered: true }
    },
    raw,
  )
  if (result.ok) await notifyQuestionAnswered(ctx, result.data.id)
  return result
}
