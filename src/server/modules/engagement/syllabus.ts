import "server-only"
import { z } from "zod"
import { coverage, expectedShare } from "@/lib/engagement-rules"
import { campusToday, startOfWeek } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo, requirePermission } from "@/server/guards/guards"
import { taughtBatchIds, trainerSwitchOn } from "@/server/modules/lms/scope"
import type { PlanRow } from "@/components/lms/lesson-planner"

// Syllabus topics typed in by the desk (Call 7) and trainers' weekly lesson
// plans; coverage = topics marked taught.

const iso = (d: Date) => d.toISOString().slice(0, 10)
type Db = Context["db"] | TenantTx

export type Syllabus = Record<string, { unit: string; topics: string[] }[]>

/** Each course's units (course order) with their topics, by title. */
export async function syllabusFor(
  db: Db,
  courseIds: string[],
): Promise<Syllabus> {
  const [courses, topics] = await Promise.all([
    db.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, units: true },
    }),
    db.syllabusTopic.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: { sortOrder: "asc" },
    }),
  ])
  const out: Syllabus = {}
  for (const c of courses) {
    const units = (c.units as string[]).map((unit) => ({
      unit,
      topics: topics
        .filter((t) => t.courseId === c.id && t.unit === unit)
        .map((t) => t.title),
    }))
    out[c.id] = units.filter((u) => u.topics.length)
  }
  return out
}

/** The desk's syllabus editor: every active course with all its units. */
export async function syllabusEditor(ctx: Context) {
  await requirePermission(ctx, "lessons", "full")
  const courses = await ctx.db.course.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, units: true },
  })
  const topics = await ctx.db.syllabusTopic.findMany({
    where: { courseId: { in: courses.map((c) => c.id) } },
    orderBy: { sortOrder: "asc" },
  })
  return courses.map((c) => ({
    id: c.id,
    name: c.name,
    units: (c.units as string[]).map((unit) => ({
      unit,
      topics: topics
        .filter((t) => t.courseId === c.id && t.unit === unit)
        .map((t) => t.title),
    })),
  }))
}

export function saveSyllabusFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        courseId: z.string().min(1),
        unit: z.string().min(1),
        topics: z
          .array(z.string().trim().min(1).max(200))
          .max(40, "Up to 40 topics per unit."),
      }),
      module: "lms",
      permission: { module: "lessons", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "syllabus",
        recordId: input.courseId,
        summary: `Saved ${input.topics.length} syllabus topics for ${input.unit}`,
      }),
    },
    async ({ tx }, input) => {
      const course = await tx.course.findFirst({
        where: { id: input.courseId },
        select: { units: true },
      })
      if (!course) throw new ActionError("This course no longer exists.")
      if (!(course.units as string[]).includes(input.unit))
        throw new ActionError("This unit is not on the course.")
      const titles = [...new Set(input.topics)]
      const all = await tx.syllabusTopic.findMany({
        where: { courseId: input.courseId },
      })
      const elsewhere = new Set(
        all.filter((t) => t.unit !== input.unit).map((t) => t.title),
      )
      const clash = titles.find((t) => elsewhere.has(t))
      if (clash)
        throw new ActionError(`“${clash}” is already a topic of another unit.`)
      const mine = all.filter((t) => t.unit === input.unit)
      const removed = mine.filter((t) => !titles.includes(t.title))
      if (removed.length) {
        const used = await tx.lessonPlan.findFirst({
          where: {
            topics: { some: { topicId: { in: removed.map((t) => t.id) } } },
          },
          select: { id: true },
        })
        if (used)
          throw new ActionError(
            "A topic you removed is in a lesson plan; keep it or take it out of the plan first.",
          )
        await tx.syllabusTopic.deleteMany({
          where: { id: { in: removed.map((t) => t.id) } },
        })
      }
      for (const [i, title] of titles.entries()) {
        const found = mine.find((t) => t.title === title)
        if (found)
          await tx.syllabusTopic.update({
            where: { id: found.id },
            data: { sortOrder: i },
          })
        else
          await tx.syllabusTopic.create({
            data: {
              tenantId: ctx.tenantId,
              courseId: input.courseId,
              unit: input.unit,
              title,
              sortOrder: i,
            },
          })
      }
      return { count: titles.length }
    },
    raw,
  )
}

async function plannerScope(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "lessons", "view")
  if (await canDo(ctx, "lessons", "full")) return null
  if (ctx.viewer?.role === "trainer") return taughtBatchIds(ctx)
  return []
}

/** The trainer's planner: their batches, syllabus, weeks and saved plans. */
export async function plannerView(ctx: Context) {
  const scope = await plannerScope(ctx)
  const batches = await ctx.db.batch.findMany({
    where: {
      status: { not: "COMPLETED" },
      ...(scope ? { id: { in: scope } } : {}),
    },
    orderBy: { code: "asc" },
    select: { id: true, code: true, courseId: true, startDate: true },
  })
  const [syllabus, plans] = await Promise.all([
    syllabusFor(ctx.db, [...new Set(batches.map((b) => b.courseId))]),
    lessonPlans(
      ctx,
      batches.map((b) => b.id),
    ),
  ])
  return { batches, syllabus, plans }
}

export async function lessonPlans(
  ctx: Context,
  batchIds: string[],
): Promise<PlanRow[]> {
  const rows = await ctx.db.lessonPlan.findMany({
    where: { batchId: { in: batchIds } },
    orderBy: { weekStart: "asc" },
    include: { topics: true },
  })
  const topicIds = [
    ...new Set(rows.flatMap((p) => p.topics.map((t) => t.topicId))),
  ]
  const titles = new Map(
    (
      await ctx.db.syllabusTopic.findMany({
        where: { id: { in: topicIds } },
        select: { id: true, title: true },
      })
    ).map((t) => [t.id, t.title]),
  )
  return rows.map((p) => ({
    id: p.id,
    batchId: p.batchId,
    weekStart: iso(p.weekStart),
    weekLabel: "",
    notes: p.notes ?? "",
    topics: p.topics.map((t) => titles.get(t.topicId) ?? ""),
    taught: p.topics
      .filter((t) => t.taughtAt)
      .map((t) => titles.get(t.topicId) ?? ""),
  }))
}

export function saveLessonPlanFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        batchId: z.string().min(1),
        weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        topics: z.array(z.string()).max(80),
        taught: z.array(z.string()).max(80),
        notes: z.string().max(2000).default(""),
      }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "lesson_plan",
        recordId: input.batchId,
        summary: `Saved the lesson plan for the week of ${input.weekStart}`,
      }),
    },
    async ({ tx }, input) => {
      if (!(await canDo(ctx, "lessons", "full"))) {
        if (
          ctx.viewer?.role !== "trainer" ||
          !(await taughtBatchIds(ctx)).includes(input.batchId) ||
          !(await trainerSwitchOn(ctx, "lessons.manage"))
        )
          throw new AccessError("FORBIDDEN")
      }
      if (startOfWeek(input.weekStart) !== input.weekStart)
        throw new ActionError("A plan starts on the first day of a week.")
      const batch = await tx.batch.findFirst({
        where: { id: input.batchId },
        select: { courseId: true },
      })
      if (!batch) throw new ActionError("This batch no longer exists.")
      const topics = await tx.syllabusTopic.findMany({
        where: { courseId: batch.courseId, title: { in: input.topics } },
        select: { id: true, title: true },
      })
      if (topics.length !== new Set(input.topics).size)
        throw new ActionError("Pick topics from this course's syllabus.")
      if (input.taught.some((t) => !input.topics.includes(t)))
        throw new ActionError("Only planned topics can be marked as taught.")
      const now = new Date()
      const rows = topics.map((t) => ({
        topicId: t.id,
        taughtAt: input.taught.includes(t.title) ? now : null,
      }))
      const weekStart = new Date(`${input.weekStart}T00:00:00Z`)
      const existing = await tx.lessonPlan.findFirst({
        where: { batchId: input.batchId, weekStart },
        include: { topics: true },
      })
      if (existing) {
        // Keep the first "taught" time of topics that stay taught.
        const before = new Map(
          existing.topics.map((t) => [t.topicId, t.taughtAt]),
        )
        await tx.lessonPlan.update({
          where: { id: existing.id },
          data: {
            notes: input.notes || null,
            topics: {
              deleteMany: {},
              create: rows.map((r) => ({
                ...r,
                taughtAt: r.taughtAt
                  ? (before.get(r.topicId) ?? r.taughtAt)
                  : null,
              })),
            },
          },
        })
        return { id: existing.id }
      }
      const plan = await tx.lessonPlan.create({
        data: {
          tenantId: ctx.tenantId,
          trainerId: ctx.viewer!.membershipId,
          batchId: input.batchId,
          weekStart,
          notes: input.notes || null,
          topics: { create: rows },
        },
      })
      return { id: plan.id }
    },
    raw,
  )
}

export type CoverageCard = {
  id: string
  code: string
  expected: number
  all: { taught: number; total: number; percent: number }
  units: { unit: string; percent: number; left: string[] }[]
}

/** Coverage of every running batch whose course has topics (desk only). */
export async function syllabusCoverage(ctx: Context): Promise<CoverageCard[]> {
  await requirePermission(ctx, "lessons", "full")
  const batches = await ctx.db.batch.findMany({
    where: { status: { not: "COMPLETED" } },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      courseId: true,
      startDate: true,
      endDate: true,
    },
  })
  const syllabus = await syllabusFor(ctx.db, [
    ...new Set(batches.map((b) => b.courseId)),
  ])
  const plans = await lessonPlans(
    ctx,
    batches.map((b) => b.id),
  )
  const today = campusToday()
  return batches
    .filter((b) => syllabus[b.courseId]?.length)
    .map((b) => {
      const units = syllabus[b.courseId]!
      const taught = new Set(
        plans.filter((p) => p.batchId === b.id).flatMap((p) => p.taught),
      )
      return {
        id: b.id,
        code: b.code,
        expected: expectedShare(iso(b.startDate), iso(b.endDate), today),
        all: coverage(
          units.flatMap((u) => u.topics),
          taught,
        ),
        units: units.map((u) => ({
          unit: u.unit,
          percent: coverage(u.topics, taught).percent,
          left: u.topics.filter((t) => !taught.has(t)),
        })),
      }
    })
}
