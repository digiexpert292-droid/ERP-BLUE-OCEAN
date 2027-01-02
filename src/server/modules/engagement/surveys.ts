import "server-only"
import { adminDelete } from "@/server/actions/admin-delete"
import { z } from "zod"
import { Prisma } from "@/generated/prisma/client"
import type { SurveyQuestionKind } from "@/generated/prisma/enums"
import type { SurveyQuestion, SurveyResponse } from "@/lib/engagement-rules"
import { addDays, campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { notifySurveySent } from "@/server/modules/comms/learning-notices"
import { currentStudent } from "@/server/modules/lms/scope"

// Student surveys (Call 8): all students, one course or one batch; open from
// the day sent until the close date. Anonymous answers never store who
// answered — `survey_completions` (kept apart) stops a second answer.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const kindFromDb: Record<SurveyQuestionKind, SurveyQuestion["kind"]> = {
  RATING: "rating",
  CHOICE: "choice",
  TEXT: "text",
}
const kindToDb = { rating: "RATING", choice: "CHOICE", text: "TEXT" } as const

type Audience =
  | { kind: "all" }
  | { kind: "course"; courseId: string }
  | { kind: "batch"; batchId: string }

const audienceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("course"), courseId: z.string().min(1) }),
  z.object({ kind: z.literal("batch"), batchId: z.string().min(1) }),
])

export type SurveyCard = {
  id: string
  title: string
  audience: string
  /** The audience as the builder's choice value. */
  audienceValue: string
  anonymous: boolean
  closes: string
  status: "Open" | "Closed"
  questions: SurveyQuestion[]
  responses: SurveyResponse[]
}

/** Audience choices for the builder: all students, each course, each batch. */
export async function surveyAudiences(ctx: Context) {
  await requirePermission(ctx, "lessons", "full")
  const [courses, batches] = await Promise.all([
    ctx.db.course.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    ctx.db.batch.findMany({
      where: { status: { not: "COMPLETED" } },
      orderBy: { code: "asc" },
      select: { id: true, code: true },
    }),
  ])
  return [
    { value: JSON.stringify({ kind: "all" }), label: "All students" },
    ...courses.map((c) => ({
      value: JSON.stringify({ kind: "course", courseId: c.id }),
      label: `Course · ${c.name}`,
    })),
    ...batches.map((b) => ({
      value: JSON.stringify({ kind: "batch", batchId: b.id }),
      label: `Batch · ${b.code}`,
    })),
  ]
}

export async function listSurveys(ctx: Context): Promise<SurveyCard[]> {
  await requirePermission(ctx, "lessons", "full")
  const today = campusToday()
  const [rows, labels] = await Promise.all([
    ctx.db.survey.findMany({
      orderBy: { opens: "desc" },
      include: {
        questions: { orderBy: { sortOrder: "asc" } },
        responses: { include: { answers: true } },
      },
    }),
    surveyAudiences(ctx),
  ])
  const named = rows.filter((s) => !s.anonymous)
  const userIds = [
    ...new Set(
      named.flatMap((s) =>
        s.responses.map((r) => r.respondentId!).filter(Boolean),
      ),
    ),
  ]
  const users = new Map(
    (
      await ctx.db.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u.name]),
  )
  return rows.map((s) => ({
    id: s.id,
    title: s.title,
    audience:
      labels.find((l) => l.value === JSON.stringify(s.audience))?.label ??
      "Students",
    audienceValue: JSON.stringify(s.audience),
    anonymous: s.anonymous,
    closes: iso(s.closes),
    status: iso(s.closes) >= today ? "Open" : "Closed",
    questions: s.questions.map((q) => ({
      id: q.id,
      kind: kindFromDb[q.kind],
      text: q.text,
      options: (q.options as string[] | null) ?? undefined,
    })),
    // Anonymous surveys never carry a name or a user id to the page.
    responses: s.responses.map((r, i) => ({
      respondentId: s.anonymous ? `r${i + 1}` : (r.respondentId ?? `r${i + 1}`),
      respondentName: s.anonymous
        ? ""
        : (users.get(r.respondentId ?? "") ?? ""),
      answers: Object.fromEntries(
        r.answers.map((a) => {
          const q = s.questions.find((x) => x.id === a.questionId)
          return [
            a.questionId,
            q?.kind === "RATING" ? Number(a.value) : a.value,
          ]
        }),
      ),
    })),
  }))
}

const questionSchema = z
  .object({
    kind: z.enum(["rating", "choice", "text"]),
    text: z.string().trim().min(3, "Write each question.").max(300),
    options: z.array(z.string().trim().min(1).max(100)).optional(),
  })
  .refine(
    (q) =>
      q.kind !== "choice" ||
      ((q.options?.length ?? 0) >= 2 && (q.options?.length ?? 0) <= 10),
    { message: "A choice question needs 2 to 10 options." },
  )

const surveySchema = z.object({
  title: z.string().trim().min(3, "Give the survey a title.").max(160),
  audience: audienceSchema,
  anonymous: z.boolean(),
  closes: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a close date."),
  questions: z.array(questionSchema).min(1).max(30),
})
type SurveyInput = z.infer<typeof surveySchema>

const notPast = (closes: string) => {
  if (closes < campusToday())
    throw new ActionError("The close date cannot be in the past.")
}

async function assertAudience(tx: TenantTx, a: Audience) {
  if (
    a.kind === "course" &&
    !(await tx.course.findFirst({
      where: { id: a.courseId },
      select: { id: true },
    }))
  )
    throw new ActionError("This course no longer exists.")
  if (
    a.kind === "batch" &&
    !(await tx.batch.findFirst({
      where: { id: a.batchId },
      select: { id: true },
    }))
  )
    throw new ActionError("This batch no longer exists.")
}

const questionRows = (questions: SurveyInput["questions"]) =>
  questions.map((q, i) => ({
    kind: kindToDb[q.kind],
    text: q.text,
    options: q.kind === "choice" ? q.options : undefined,
    sortOrder: i,
  }))

/** Tells the students a survey is for; never fails the save. */
const tellStudents = (
  ctx: Context,
  s: { title: string; closes: string; audience: Audience },
) =>
  notifySurveySent(
    ctx,
    s,
    s.audience.kind === "course"
      ? { courseId: s.audience.courseId }
      : s.audience.kind === "batch"
        ? { batchId: s.audience.batchId }
        : {},
  )

export async function sendSurveyFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: surveySchema,
      module: "lms",
      permission: { module: "lessons", level: "full" },
      audit: (input, r: { id: string }) => ({
        action: "create",
        module: "lms",
        recordType: "survey",
        recordId: r.id,
        summary: `Sent survey "${input.title}"`,
      }),
    },
    async ({ tx }, input) => {
      notPast(input.closes)
      await assertAudience(tx, input.audience)
      const s = await tx.survey.create({
        data: {
          tenantId: ctx.tenantId,
          title: input.title,
          audience: input.audience,
          anonymous: input.anonymous,
          opens: new Date(`${campusToday()}T00:00:00Z`),
          closes: new Date(`${input.closes}T00:00:00Z`),
          questions: { create: questionRows(input.questions) },
        },
      })
      return { id: s.id }
    },
    raw,
  )
  if (result.ok) await tellStudents(ctx, surveySchema.parse(raw))
  return result
}

/**
 * Edits a survey. Once someone answered, only its title and close date change:
 * the answers belong to the questions as they were asked. A later close date
 * opens a closed survey again.
 */
export function updateSurveyFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: surveySchema.extend({ id: z.string().min(1) }),
      module: "lms",
      permission: { module: "lessons", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "survey",
        recordId: input.id,
        summary: `Edited survey "${input.title}" (closes ${input.closes})`,
      }),
    },
    async ({ tx }, input) => {
      const s = await tx.survey.findFirst({
        where: { id: input.id },
        include: { _count: { select: { responses: true, completions: true } } },
      })
      if (!s) throw new ActionError("This survey no longer exists.")
      if (input.closes !== iso(s.closes)) notPast(input.closes)
      const answered = s._count.responses + s._count.completions > 0
      if (!answered) await assertAudience(tx, input.audience)
      await tx.survey.update({
        where: { id: s.id },
        data: {
          title: input.title,
          closes: new Date(`${input.closes}T00:00:00Z`),
          ...(answered
            ? {}
            : {
                audience: input.audience,
                anonymous: input.anonymous,
                questions: {
                  deleteMany: {},
                  create: questionRows(input.questions),
                },
              }),
        },
      })
      return { id: s.id }
    },
    raw,
  )
}

/** Stops a survey now: students can no longer see or answer it. */
export function closeSurveyFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "lms",
      permission: { module: "lessons", level: "full" },
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "lms",
        recordType: "survey",
        recordId: input.id,
        summary: `Closed survey "${r.title}"`,
      }),
    },
    async ({ tx }, input) => {
      const s = await tx.survey.findFirst({ where: { id: input.id } })
      if (!s) throw new ActionError("This survey no longer exists.")
      const today = campusToday()
      if (iso(s.closes) < today)
        throw new ActionError("This survey is already closed.")
      // Open through its last day, so the last day becomes yesterday.
      await tx.survey.update({
        where: { id: s.id },
        data: { closes: new Date(`${addDays(today, -1)}T00:00:00Z`) },
      })
      return { title: s.title }
    },
    raw,
  )
}

/** Whether a survey's audience includes the student. */
async function aimedAt(
  db: Context["db"],
  audience: Audience,
  student: { batchIds: string[] },
) {
  if (audience.kind === "all") return true
  if (audience.kind === "batch")
    return student.batchIds.includes(audience.batchId)
  const n = await db.batch.count({
    where: { id: { in: student.batchIds }, courseId: audience.courseId },
  })
  return n > 0
}

export type OpenSurvey = {
  id: string
  title: string
  anonymous: boolean
  closes: string
  questions: SurveyQuestion[]
}

export async function mySurveys(ctx: Context): Promise<OpenSurvey[]> {
  await requirePermission(ctx, "lessons", "view")
  const me = await currentStudent(ctx.db, ctx)
  if (!me) return []
  const today = new Date(`${campusToday()}T00:00:00Z`)
  const rows = await ctx.db.survey.findMany({
    where: {
      opens: { lte: today },
      closes: { gte: today },
      completions: { none: { userId: ctx.viewer!.membershipId } },
    },
    orderBy: { closes: "asc" },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  })
  const out: OpenSurvey[] = []
  for (const s of rows)
    if (await aimedAt(ctx.db, s.audience as Audience, me))
      out.push({
        id: s.id,
        title: s.title,
        anonymous: s.anonymous,
        closes: iso(s.closes),
        questions: s.questions.map((q) => ({
          id: q.id,
          kind: kindFromDb[q.kind],
          text: q.text,
          options: (q.options as string[] | null) ?? undefined,
        })),
      })
  return out
}

export function answerSurveyFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        surveyId: z.string().min(1),
        answers: z
          .array(
            z.object({
              questionId: z.string().min(1),
              value: z.union([z.string().max(2000), z.number()]),
            }),
          )
          .max(30),
      }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      // No audit row: it would tie the student to an anonymous survey.
    },
    async ({ tx }, input) => {
      const me = await currentStudent(tx, ctx)
      if (!me) throw new ActionError("Only students answer surveys.")
      const s = await tx.survey.findFirst({
        where: { id: input.surveyId },
        include: { questions: true },
      })
      if (!s) throw new ActionError("This survey no longer exists.")
      const today = campusToday()
      if (iso(s.opens) > today || iso(s.closes) < today)
        throw new ActionError("This survey is closed.")
      if (!(await aimedAt(ctx.db, s.audience as Audience, me)))
        throw new ActionError("This survey is not for you.")
      const given = new Map(input.answers.map((a) => [a.questionId, a.value]))
      const rows: { questionId: string; value: string }[] = []
      for (const q of s.questions) {
        const v = given.get(q.id)
        if (q.kind === "TEXT") {
          if (typeof v === "string" && v.trim())
            rows.push({ questionId: q.id, value: v.trim() })
          continue
        }
        if (v === undefined) throw new ActionError("Answer every question.")
        if (q.kind === "RATING") {
          const n = Number(v)
          if (!Number.isInteger(n) || n < 1 || n > 5)
            throw new ActionError("Ratings go from 1 to 5.")
          rows.push({ questionId: q.id, value: String(n) })
        } else {
          if (!((q.options as string[] | null) ?? []).includes(String(v)))
            throw new ActionError("Pick one of the options.")
          rows.push({ questionId: q.id, value: String(v) })
        }
      }
      try {
        await tx.surveyCompletion.create({
          data: {
            tenantId: ctx.tenantId,
            surveyId: s.id,
            userId: ctx.viewer!.membershipId,
          },
        })
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2002"
        )
          throw new ActionError("You have already answered this survey.")
        throw e
      }
      await tx.surveyResponse.create({
        data: {
          tenantId: ctx.tenantId,
          surveyId: s.id,
          respondentId: s.anonymous ? null : ctx.viewer!.membershipId,
          answers: { create: rows },
        },
      })
      return { id: s.id }
    },
    raw,
  )
}

/** Deletes a survey nobody has answered. */
export const deleteSurveyFor = adminDelete(
  {
    module: "lms",
    permission: "lessons",
    recordType: "survey",
    what: "Survey",
  },
  async ({ tx }, id) => {
    const found = await tx.survey.findFirst({
      where: { id },
      select: {
        title: true,
        _count: { select: { responses: true, completions: true } },
      },
    })
    if (!found) throw new ActionError("This survey no longer exists.")
    if (found._count.responses || found._count.completions)
      throw new ActionError(
        "Students have answered this survey, so it can't be deleted.",
      )
    await tx.survey.delete({ where: { id } })
    return found.title
  },
)
