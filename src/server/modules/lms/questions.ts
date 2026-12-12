import "server-only"
import { z } from "zod"
import type {
  Difficulty as DbDifficulty,
  QuestionType as DbQuestionType,
} from "@/generated/prisma/enums"
import {
  difficulties,
  questionError,
  questionTypes,
  type Question,
  type QuestionType,
} from "@/lib/lms-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { assertQuestionCourse, questionScope } from "./scope"

// The question bank: questions per course and unit, of ten types, that
// quizzes are built from. A question quizzes or answers still use is archived
// rather than deleted, so past attempts keep their questions.

const typeToDb = {
  "Multiple choice": "MULTIPLE_CHOICE",
  "True / false": "TRUE_FALSE",
  "Short answer": "SHORT_ANSWER",
  "Multi-select": "MULTI_SELECT",
  "Fill in the blank": "FILL_IN_BLANK",
  Matching: "MATCHING",
  Ordering: "ORDERING",
  Numeric: "NUMERIC",
  Essay: "ESSAY",
  "File response": "FILE_RESPONSE",
} as const satisfies Record<QuestionType, DbQuestionType>

const typeFromDb = Object.fromEntries(
  Object.entries(typeToDb).map(([k, v]) => [v, k]),
) as Record<DbQuestionType, QuestionType>

const difficultyToDb = {
  Easy: "EASY",
  Medium: "MEDIUM",
  Hard: "HARD",
} as const satisfies Record<Question["difficulty"], DbDifficulty>

const difficultyFromDb: Record<DbDifficulty, Question["difficulty"]> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
}

/** Answer data kept in the `data` column. */
type QuestionData = Pick<
  Question,
  "answers" | "accepted" | "pairs" | "order" | "numeric" | "tags" | "outcome"
>

type QuestionRow = {
  id: string
  courseId: string
  unit: string
  type: DbQuestionType
  text: string
  options: unknown
  answerIndex: number | null
  data: unknown
  marks: number
  difficulty: DbDifficulty
}

export function questionFromDb(r: QuestionRow): Question {
  const data = (r.data ?? {}) as QuestionData
  return {
    id: r.id,
    courseId: r.courseId,
    unit: r.unit,
    type: typeFromDb[r.type],
    text: r.text,
    options: (r.options as string[] | null) ?? undefined,
    answer: r.answerIndex ?? undefined,
    ...data,
    marks: r.marks,
    difficulty: difficultyFromDb[r.difficulty],
  }
}

/** Only the fields a question's type uses, ready for the database. */
function questionToDb(q: Question) {
  const data: QuestionData = {
    answers: q.type === "Multi-select" ? q.answers : undefined,
    accepted: q.type === "Fill in the blank" ? q.accepted : undefined,
    pairs: q.type === "Matching" ? q.pairs : undefined,
    order: q.type === "Ordering" ? q.order : undefined,
    numeric: q.type === "Numeric" ? q.numeric : undefined,
    tags: q.tags?.length ? q.tags : undefined,
    outcome: q.outcome || undefined,
  }
  const hasOptions = ["Multiple choice", "True / false", "Multi-select"]
  return {
    unit: q.unit,
    type: typeToDb[q.type],
    text: q.text,
    options: hasOptions.includes(q.type) ? q.options : undefined,
    answerIndex:
      q.type === "Multiple choice" || q.type === "True / false"
        ? q.answer
        : null,
    data: JSON.parse(JSON.stringify(data)) as object,
    marks: q.marks,
    difficulty: difficultyToDb[q.difficulty],
  }
}

// ---------- Reads ----------

export type BankCourse = { id: string; name: string; units: string[] }

/** Courses whose question bank the viewer manages. */
export async function questionCourses(ctx: Context): Promise<BankCourse[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await questionScope(ctx)
  if (scope && !scope.length) return []
  const rows = await ctx.db.course.findMany({
    where: {
      status: { not: "ARCHIVED" },
      ...(scope ? { id: { in: scope } } : {}),
    },
    select: { id: true, name: true, units: true },
    orderBy: { name: "asc" },
  })
  return rows.map((c) => ({ ...c, units: c.units as string[] }))
}

/** Questions of the viewer's courses (archived ones left out). */
export async function listQuestions(
  ctx: Context,
  filter: {
    courseId?: string
    unit?: string
    type?: QuestionType
    difficulty?: Question["difficulty"]
  } = {},
): Promise<Question[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await questionScope(ctx)
  if (scope && !scope.length) return []
  if (filter.courseId && scope && !scope.includes(filter.courseId)) return []
  const rows = await ctx.db.question.findMany({
    where: {
      archivedAt: null,
      ...(filter.courseId
        ? { courseId: filter.courseId }
        : scope
          ? { courseId: { in: scope } }
          : {}),
      ...(filter.unit ? { unit: filter.unit } : {}),
      ...(filter.type ? { type: typeToDb[filter.type] } : {}),
      ...(filter.difficulty
        ? { difficulty: difficultyToDb[filter.difficulty] }
        : {}),
    },
    orderBy: [{ unit: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(questionFromDb)
}

// ---------- Saves ----------

const text = (max: number) => z.string().trim().max(max)

export const questionSchema = z.object({
  id: z.string().optional(),
  courseId: z.string().min(1),
  unit: text(160).min(1, "Pick a unit."),
  type: z.enum(questionTypes as [QuestionType, ...QuestionType[]]),
  text: text(5000),
  options: z.array(text(500)).max(6).optional(),
  answer: z.number().int().optional(),
  answers: z.array(z.number().int()).max(6).optional(),
  accepted: z.array(text(200)).max(20).optional(),
  pairs: z
    .array(z.tuple([text(200), text(200)]))
    .max(12)
    .optional(),
  order: z.array(text(200)).max(12).optional(),
  numeric: z.object({ value: z.number(), tolerance: z.number() }).optional(),
  tags: z.array(text(40)).max(10).optional(),
  outcome: text(40).optional(),
  marks: z.number().int(),
  difficulty: z.enum(
    difficulties as [Question["difficulty"], ...Question["difficulty"][]],
  ),
})

type QuestionInput = z.infer<typeof questionSchema>

/** Why a question cannot go into this course's bank, or null. */
function bankError(q: QuestionInput, units: string[]): string | null {
  if (!units.includes(q.unit))
    return `“${q.unit}” is not a unit of this course.`
  return questionError({ ...q, id: q.id ?? "" })
}

async function courseUnits(tx: TenantTx, courseId: string): Promise<string[]> {
  const course = await tx.course.findFirst({
    where: { id: courseId },
    select: { units: true },
  })
  if (!course) throw new ActionError("This course no longer exists.")
  return course.units as string[]
}

/** Whether students have answered the question in a quiz attempt. */
async function answered(tx: TenantTx, id: string): Promise<boolean> {
  return (await tx.quizAnswer.count({ where: { questionId: id } })) > 0
}

const audit = (summary: string, recordId: string, created = false) => ({
  action: created ? ("create" as const) : ("update" as const),
  module: "assessments",
  recordType: "question",
  recordId,
  summary,
})

const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s)

export function saveQuestionFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: questionSchema,
      module: "assessments",
      // Trainers hold "own" access; assertQuestionCourse checks the course.
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { id: string; created: boolean }) =>
        audit(
          `${r.created ? "Added" : "Edited"} question “${short(input.text)}”`,
          r.id,
          r.created,
        ),
    },
    async ({ tx }, input) => {
      await assertQuestionCourse(ctx, input.courseId)
      const error = bankError(input, await courseUnits(tx, input.courseId))
      if (error) throw new ActionError(error)
      const data = questionToDb({ ...input, id: input.id ?? "" })

      if (input.id) {
        const current = await tx.question.findFirst({
          where: { id: input.id, archivedAt: null },
          select: { courseId: true },
        })
        if (!current) throw new ActionError("This question no longer exists.")
        if (current.courseId !== input.courseId)
          throw new ActionError("A question stays in its course's bank.")
        if (await answered(tx, input.id))
          throw new ActionError(
            "Students have answered this question; add a new one instead.",
          )
        await tx.question.update({ where: { id: input.id }, data })
        return { id: input.id, created: false }
      }
      const q = await tx.question.create({
        data: { ...data, tenantId: ctx.tenantId, courseId: input.courseId },
      })
      return { id: q.id, created: true }
    },
    raw,
  )
}

/**
 * Deletes a question, or archives it when a quiz or an attempt uses it (it
 * then leaves the bank but past quizzes keep it).
 */
export function deleteQuestionFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { text: string; archived: boolean }) => ({
        action: "delete",
        module: "assessments",
        recordType: "question",
        recordId: input.id,
        summary: `${r.archived ? "Archived" : "Deleted"} question “${short(r.text)}”`,
      }),
    },
    async ({ tx }, input) => {
      const q = await tx.question.findFirst({
        where: { id: input.id, archivedAt: null },
        select: { courseId: true, text: true },
      })
      if (!q) throw new ActionError("This question no longer exists.")
      await assertQuestionCourse(ctx, q.courseId)
      const used =
        (await answered(tx, input.id)) ||
        (await tx.quizQuestion.count({ where: { questionId: input.id } })) > 0
      if (used)
        await tx.question.update({
          where: { id: input.id },
          data: { archivedAt: new Date() },
        })
      else await tx.question.delete({ where: { id: input.id } })
      return { text: q.text, archived: used }
    },
    raw,
  )
}

/**
 * Adds many questions at once (a CSV import or AI-drafted questions). Every
 * row is checked; if any fails nothing is added and each bad row is listed.
 */
export function importQuestionsFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        courseId: z.string().min(1),
        rows: z
          .array(
            z.object({
              line: z.number().int().min(1),
              question: z.unknown(),
            }),
          )
          .min(1, "There are no questions to import.")
          .max(500, "Import at most 500 questions at a time."),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { added: number }) => ({
        action: "create",
        module: "assessments",
        recordType: "question",
        recordId: input.courseId,
        summary: `Imported ${r.added} question${r.added === 1 ? "" : "s"} into the bank`,
      }),
    },
    async ({ tx }, input) => {
      await assertQuestionCourse(ctx, input.courseId)
      const units = await courseUnits(tx, input.courseId)
      const good: QuestionInput[] = []
      const errors: string[] = []
      for (const row of input.rows) {
        const parsed = questionSchema.safeParse({
          ...(row.question as object),
          id: undefined,
          courseId: input.courseId,
        })
        const error = parsed.success
          ? bankError(parsed.data, units)
          : "The row is incomplete."
        if (error) errors.push(`Row ${row.line}: ${error}`)
        else if (parsed.success) good.push(parsed.data)
      }
      if (errors.length)
        throw new ActionError(
          `Nothing was imported. Fix ${errors.length === 1 ? "this row" : "these rows"} and try again.`,
          { rows: errors },
        )
      await tx.question.createMany({
        data: good.map((q) => ({
          ...questionToDb({ ...q, id: "" }),
          tenantId: ctx.tenantId,
          courseId: input.courseId,
        })),
      })
      return { added: good.length }
    },
    raw,
  )
}
