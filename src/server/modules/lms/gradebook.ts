import "server-only"
import { z } from "zod"
import type { GradeSource } from "@/generated/prisma/enums"
import { categoryPercent, weightedTotal } from "@/lib/lms-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { assertBatchWork, assessmentScope, mayDo } from "./scope"

// The gradebook of a batch: categories with weights, an item per published
// assignment, published quiz and approved unit sheet, and an entry per
// student. Items follow their source (Call 7): each save of the source calls
// syncGradeItem, which puts the item in the batch's default category for
// that source and copies the marks over. An override needs a reason, is
// audited, and is kept when the source changes later.

const seated = { status: { not: "CANCELLED" as const } }
const round2 = (n: number) => Math.round(n * 100) / 100

/** Default categories a batch starts with, the first time an item lands. */
const DEFAULT_CATEGORIES: {
  source: GradeSource
  name: string
  weight: number
}[] = [
  { source: "ASSIGNMENT", name: "Assignments", weight: 40 },
  { source: "QUIZ", name: "Quizzes", weight: 20 },
  { source: "UNIT_MARKS", name: "Unit marks", weight: 40 },
]

export type GradeKind = "ASSIGNMENT" | "QUIZ" | "UNIT_MARKS"

type Source = {
  tenantId: string
  batchId: string
  title: string
  max: number
  /** studentId → score out of `max`. */
  scores: Map<string, number>
}

/**
 * The source as the gradebook sees it, null while it is not counted (a
 * returned sheet, a draft), or "gone" once it was deleted.
 */
async function readSource(
  tx: TenantTx,
  kind: GradeKind,
  id: string,
): Promise<Source | null | "gone"> {
  if (kind === "ASSIGNMENT") {
    const a = await tx.assignment.findFirst({
      where: { id },
      include: { submissions: { where: { marks: { not: null } } } },
    })
    if (!a) return "gone"
    if (a.status === "DRAFT") return null
    return {
      tenantId: a.tenantId,
      batchId: a.batchId,
      title: a.title,
      max: a.maxMarks,
      scores: new Map(a.submissions.map((s) => [s.studentId, s.marks!])),
    }
  }
  if (kind === "QUIZ") {
    const q = await tx.quiz.findFirst({
      where: { id },
      include: {
        questions: {
          select: { question: { select: { id: true, marks: true } } },
        },
        attempts: { where: { submittedAt: { not: null } } },
      },
    })
    if (!q) return "gone"
    if (q.status !== "PUBLISHED" && q.status !== "CLOSED") return null
    const marksOf = new Map(
      q.questions.map((x) => [x.question.id, x.question.marks]),
    )
    const total = [...marksOf.values()].reduce((n, m) => n + m, 0)
    const drawn = await tx.questionPool.count({ where: { quizId: q.id } })
    // With a random draw, attempts differ in marks: the item counts in percent.
    const max = drawn ? 100 : total
    const scores = new Map<string, number>()
    for (const a of q.attempts) {
      const attemptMax = a.questionIds.reduce(
        (n, qid) => n + (marksOf.get(qid) ?? 0),
        0,
      )
      if (!attemptMax) continue
      const scaled = round2((Number(a.score ?? 0) / attemptMax) * max)
      // The best attempt counts.
      if (scaled > (scores.get(a.studentId) ?? -1))
        scores.set(a.studentId, scaled)
    }
    return {
      tenantId: q.tenantId,
      batchId: q.batchId,
      title: q.title,
      max,
      scores,
    }
  }
  const sheet = await tx.unitMarkSheet.findFirst({
    where: { id },
    include: { marks: true },
  })
  if (!sheet) return "gone"
  if (sheet.status !== "APPROVED") return null
  return {
    tenantId: sheet.tenantId,
    batchId: sheet.batchId,
    title: sheet.unit,
    max: 100,
    scores: new Map(
      sheet.marks.flatMap((m) =>
        m.score === null ? [] : [[m.studentId, m.score] as const],
      ),
    ),
  }
}

/** The batch's default category for a source, created with the defaults if needed. */
async function defaultCategory(
  tx: TenantTx,
  tenantId: string,
  batchId: string,
  source: GradeSource,
): Promise<string> {
  const found = await tx.gradebookCategory.findFirst({
    where: { batchId, source },
  })
  if (found) return found.id
  const existing = await tx.gradebookCategory.count({ where: { batchId } })
  if (!existing) {
    // A new gradebook: all default categories at once, so weights total 100.
    await tx.gradebookCategory.createMany({
      data: DEFAULT_CATEGORIES.map((c) => ({ ...c, tenantId, batchId })),
      skipDuplicates: true,
    })
  } else {
    // Weights were set already: a missing default joins at 0 until changed.
    const d = DEFAULT_CATEGORIES.find((c) => c.source === source)!
    await tx.gradebookCategory.createMany({
      data: [{ source, name: d.name, weight: 0, tenantId, batchId }],
      skipDuplicates: true,
    })
  }
  return (
    await tx.gradebookCategory.findFirstOrThrow({
      where: { batchId, source },
    })
  ).id
}

/**
 * Creates, updates or removes the gradebook item of a source, and copies its
 * marks to the entries. Overridden entries are left as they are; while the
 * source is not counted, an item holding one is hidden instead of removed.
 */
export async function syncGradeItem(
  tx: TenantTx,
  ref: { kind: GradeKind; sourceId: string },
): Promise<void> {
  const key = { sourceKind: ref.kind, sourceId: ref.sourceId }
  const [source, item] = await Promise.all([
    readSource(tx, ref.kind, ref.sourceId),
    tx.gradeItem.findFirst({ where: key }),
  ])
  if (!source || source === "gone") {
    if (!item) return
    const kept =
      !source &&
      (await tx.gradeEntry.count({
        where: { itemId: item.id, overrideReason: { not: null } },
      }))
    if (kept)
      await tx.gradeItem.update({
        where: { id: item.id },
        data: { hidden: true },
      })
    else await tx.gradeItem.delete({ where: { id: item.id } })
    return
  }
  const data = {
    title: source.title.slice(0, 160),
    max: source.max,
    hidden: false,
  }
  const itemId = item
    ? (await tx.gradeItem.update({ where: { id: item.id }, data })).id
    : (
        await tx.gradeItem.create({
          data: {
            ...data,
            ...key,
            tenantId: source.tenantId,
            categoryId: await defaultCategory(
              tx,
              source.tenantId,
              source.batchId,
              ref.kind,
            ),
          },
        })
      ).id

  const entries = await tx.gradeEntry.findMany({ where: { itemId } })
  for (const e of entries) {
    if (e.overrideReason) continue
    const score = source.scores.get(e.studentId)
    if (score === undefined) await tx.gradeEntry.delete({ where: { id: e.id } })
    else if (Number(e.score) !== score)
      await tx.gradeEntry.update({ where: { id: e.id }, data: { score } })
  }
  const missing = [...source.scores].filter(
    ([studentId]) => !entries.some((e) => e.studentId === studentId),
  )
  if (missing.length)
    await tx.gradeEntry.createMany({
      data: missing.map(([studentId, score]) => ({
        tenantId: source.tenantId,
        itemId,
        studentId,
        score,
      })),
    })
}

// ---------- Reads ----------

export type Gradebook = {
  batchId: string
  batchCode: string
  categories: { id: string; name: string; weight: number }[]
  items: { id: string; categoryId: string; title: string; max: number }[]
  students: { id: string; name: string; studentNo: string }[]
  /** studentId → itemId → score */
  scores: Record<string, Record<string, number>>
  /** studentId → itemId → why the mark was changed */
  overrides: Record<string, Record<string, string>>
  /** studentId → itemId, for closed work never handed in (counted as 0) */
  missing: Record<string, Record<string, true>>
  /** studentId → weighted total (percent), null with nothing marked */
  totals: Record<string, number | null>
  /** Weights and marks may be changed. */
  canEdit: boolean
  /** The batch has finished. */
  finished: boolean
}

/**
 * Who handed in or sat each closed assignment and quiz, by source id, with
 * when it was due. Anyone else who was on the batch by then missed it.
 */
async function closedWork(ctx: Context, batchId: string) {
  const [assignments, quizzes] = await Promise.all([
    ctx.db.assignment.findMany({
      where: { batchId, status: "CLOSED" },
      select: {
        id: true,
        dueAt: true,
        submissions: { select: { studentId: true } },
      },
    }),
    ctx.db.quiz.findMany({
      where: { batchId, status: "CLOSED" },
      select: {
        id: true,
        closesAt: true,
        attempts: { select: { studentId: true } },
      },
    }),
  ])
  return new Map([
    ...assignments.map(
      (a) =>
        [
          a.id,
          { due: a.dueAt, by: new Set(a.submissions.map((s) => s.studentId)) },
        ] as const,
    ),
    ...quizzes.map(
      (q) =>
        [
          q.id,
          { due: q.closesAt, by: new Set(q.attempts.map((a) => a.studentId)) },
        ] as const,
    ),
  ])
}

/** A batch's gradebook, or null when the viewer does not manage the batch. */
export async function gradebookFor(
  ctx: Context,
  batchId: string,
): Promise<Gradebook | null> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.includes(batchId)) return null
  const [batch, canEdit] = await Promise.all([
    ctx.db.batch.findFirst({
      where: { id: batchId },
      select: {
        id: true,
        code: true,
        status: true,
        enrolments: {
          where: seated,
          select: {
            enrolledOn: true,
            student: { select: { id: true, name: true, studentNo: true } },
          },
          orderBy: { student: { name: "asc" } },
        },
      },
    }),
    mayDo(ctx, "marks.edit"),
  ])
  if (!batch) return null
  const [categories, closed] = await Promise.all([
    ctx.db.gradebookCategory.findMany({
      where: { batchId },
      orderBy: { name: "asc" },
      include: {
        items: {
          where: { hidden: false },
          orderBy: { title: "asc" },
          include: { entries: true },
        },
      },
    }),
    closedWork(ctx, batchId),
  ])
  const students = batch.enrolments.map((e) => e.student)
  const items = categories.flatMap((c) =>
    c.items.map((i) => ({
      id: i.id,
      categoryId: c.id,
      title: i.title,
      max: Number(i.max),
    })),
  )
  const scores: Gradebook["scores"] = {}
  const overrides: Gradebook["overrides"] = {}
  const missing: Gradebook["missing"] = {}
  for (const s of students) {
    scores[s.id] = {}
    overrides[s.id] = {}
    missing[s.id] = {}
  }
  for (const e of categories.flatMap((c) =>
    c.items.flatMap((i) => i.entries),
  )) {
    if (!scores[e.studentId]) continue
    scores[e.studentId]![e.itemId] = Number(e.score)
    if (e.overrideReason) overrides[e.studentId]![e.itemId] = e.overrideReason
  }
  // Closed work that was never handed in counts as 0. Someone who joined the
  // batch after it was due did not miss it.
  for (const item of categories.flatMap((c) => c.items)) {
    const work = item.sourceId ? closed.get(item.sourceId) : undefined
    if (!work) continue
    for (const { enrolledOn, student } of batch.enrolments)
      if (
        scores[student.id]![item.id] === undefined &&
        !work.by.has(student.id) &&
        enrolledOn <= work.due
      ) {
        scores[student.id]![item.id] = 0
        missing[student.id]![item.id] = true
      }
  }
  const weights = categories.map((c) => ({ id: c.id, weight: c.weight }))
  const totals = Object.fromEntries(
    students.map((s) => [
      s.id,
      weightedTotal(
        weights,
        Object.fromEntries(
          categories.map((c) => [
            c.id,
            categoryPercent(
              items.filter((i) => i.categoryId === c.id),
              scores[s.id]!,
            ),
          ]),
        ),
      ),
    ]),
  )
  return {
    batchId: batch.id,
    batchCode: batch.code,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      weight: c.weight,
    })),
    items,
    students,
    scores,
    overrides,
    missing,
    totals,
    canEdit,
    finished: batch.status === "COMPLETED",
  }
}

/** Gradebooks of the batches the viewer manages, finished ones last. */
export async function gradebooks(ctx: Context): Promise<Gradebook[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return []
  const batches = await ctx.db.batch.findMany({
    where: scope ? { id: { in: scope } } : {},
    orderBy: { code: "asc" },
    select: { id: true },
  })
  const books = (
    await Promise.all(batches.map((b) => gradebookFor(ctx, b.id)))
  ).filter((b): b is Gradebook => !!b)
  return [
    ...books.filter((b) => !b.finished),
    ...books.filter((b) => b.finished),
  ]
}

// ---------- Saves ----------

/** Changes the category weights of a batch; they must total 100. */
export function saveCategoriesFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        batchId: z.string().min(1),
        categories: z
          .array(
            z.object({
              id: z.string().min(1),
              weight: z.number().int().min(0).max(100),
            }),
          )
          .min(1)
          .max(20),
      }),
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { batch: string; summary: string }) => ({
        action: "update",
        module: "assessments",
        recordType: "gradebook",
        recordId: input.batchId,
        summary: `Set gradebook weights for ${r.batch}: ${r.summary}`,
      }),
    },
    async ({ tx }, input) => {
      await assertBatchWork(ctx, input.batchId, "marks.edit")
      const sum = input.categories.reduce((n, c) => n + c.weight, 0)
      if (sum !== 100)
        throw new ActionError(`The weights add up to ${sum}%; make them 100%.`)
      const [batch, categories] = await Promise.all([
        tx.batch.findFirst({
          where: { id: input.batchId },
          select: { code: true },
        }),
        tx.gradebookCategory.findMany({ where: { batchId: input.batchId } }),
      ])
      if (!batch) throw new ActionError("This batch no longer exists.")
      const ids = new Set(categories.map((c) => c.id))
      if (
        input.categories.length !== categories.length ||
        !input.categories.every((c) => ids.has(c.id))
      )
        throw new ActionError("Set a weight for every category of this batch.")
      for (const c of input.categories)
        await tx.gradebookCategory.update({
          where: { id: c.id },
          data: { weight: c.weight },
        })
      return {
        batch: batch.code,
        summary: input.categories
          .map(
            (c) =>
              `${categories.find((x) => x.id === c.id)!.name} ${c.weight}%`,
          )
          .join(", "),
      }
    },
    raw,
  )
}

/** Changes one mark by hand. The reason is required and kept with the entry. */
export function overrideEntryFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        itemId: z.string().min(1),
        studentId: z.string().min(1),
        score: z.number().min(0, "Marks cannot be below 0."),
        reason: z
          .string()
          .trim()
          .min(5, "Say why the mark changes.")
          .max(300, "Keep the reason under 300 characters."),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (
        input,
        r: { name: string; title: string; from: number | null },
      ) => ({
        action: "update",
        module: "assessments",
        recordType: "grade_entry",
        recordId: input.itemId,
        summary: `Changed ${r.name}'s mark on “${r.title}” from ${r.from ?? "none"} to ${input.score}: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const item = await tx.gradeItem.findFirst({
        where: { id: input.itemId },
        include: { category: { select: { batchId: true } } },
      })
      if (!item) throw new ActionError("This gradebook item no longer exists.")
      await assertBatchWork(ctx, item.category.batchId, "marks.edit")
      const seat = await tx.enrolment.findFirst({
        where: {
          ...seated,
          batchId: item.category.batchId,
          studentId: input.studentId,
        },
        include: { student: { select: { name: true } } },
      })
      if (!seat) throw new ActionError("This student is not on the batch.")
      const max = Number(item.max)
      if (input.score > max)
        throw new ActionError(`This item is out of ${max}.`, {
          score: [`This item is out of ${max}.`],
        })
      const data = {
        score: input.score,
        overrideReason: input.reason,
        overriddenBy: ctx.viewer!.membershipId,
      }
      const where = { itemId: item.id, studentId: input.studentId }
      const existing = await tx.gradeEntry.findFirst({ where })
      if (existing)
        await tx.gradeEntry.update({ where: { id: existing.id }, data })
      else
        await tx.gradeEntry.create({
          data: { ...data, ...where, tenantId: ctx.tenantId },
        })
      return {
        name: seat.student.name,
        title: item.title,
        from: existing ? Number(existing.score) : null,
      }
    },
    raw,
  )
}
