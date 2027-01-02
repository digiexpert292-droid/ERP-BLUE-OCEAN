import "server-only"
import { z } from "zod"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { carryUnitWork } from "./unit-renames"

// Programmes (qualification levels) and the courses offered under them.
// Permission row: "courses" (Courses & batches).

export type CourseStatus = "Draft" | "Active" | "Archived"

const toStatus = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  ARCHIVED: "Archived",
} as const
const fromStatus = {
  Draft: "DRAFT",
  Active: "ACTIVE",
  Archived: "ARCHIVED",
} as const

export type ProgrammeView = {
  id: string
  level: number
  name: string
  short: string
  equivalent: string
  duration: string
  /** The duration in months, for the edit form; null for an older free-text value. */
  durationMonths: number | null
  progression: string
  courses: number
}

export type CourseListRow = {
  id: string
  code: string
  name: string
  programme: string
  pathway: string
  units: number
  batches: number
  status: CourseStatus
}

export type CourseDetail = {
  id: string
  code: string
  name: string
  pathway: string
  credits: number
  units: string[]
  status: CourseStatus
  programmeId: string
  programme: Omit<ProgrammeView, "courses">
  batches: {
    id: string
    code: string
    intake: string
    mode: string
    students: number
    capacity: number
    status: string
  }[]
}

const modeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const
const batchStatusLabel = {
  UPCOMING: "Upcoming",
  RUNNING: "Running",
  COMPLETED: "Completed",
} as const

function programmeView(p: {
  id: string
  level: number
  name: string
  shortName: string
  equivalent: string
  duration: string
  progression: string
}) {
  return {
    id: p.id,
    level: p.level,
    name: p.name,
    short: p.shortName,
    equivalent: p.equivalent,
    duration: p.duration,
    durationMonths: monthsOf(p.duration),
    progression: p.progression,
  }
}

/** "18 months" → 18; anything else (older free text) → null. */
function monthsOf(duration: string): number | null {
  const m = /^(\d{1,3}) months?$/.exec(duration.trim())
  return m ? Number(m[1]) : null
}

export async function listProgrammes(ctx: Context): Promise<ProgrammeView[]> {
  await requirePermission(ctx, "courses", "view")
  const rows = await ctx.db.programme.findMany({
    orderBy: [{ level: "asc" }, { name: "asc" }],
    include: { _count: { select: { courses: true } } },
  })
  return rows.map((p) => ({ ...programmeView(p), courses: p._count.courses }))
}

export async function listCourses(ctx: Context): Promise<CourseListRow[]> {
  await requirePermission(ctx, "courses", "view")
  const rows = await ctx.db.course.findMany({
    orderBy: { code: "asc" },
    include: {
      programme: { select: { shortName: true } },
      _count: { select: { batches: true } },
    },
  })
  return rows.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    programme: c.programme.shortName,
    pathway: c.pathway,
    units: (c.units as string[]).length,
    batches: c._count.batches,
    status: toStatus[c.status],
  }))
}

export async function getCourse(
  ctx: Context,
  id: string,
): Promise<CourseDetail | null> {
  await requirePermission(ctx, "courses", "view")
  const c = await ctx.db.course.findFirst({
    where: { id },
    include: {
      programme: true,
      batches: {
        orderBy: { startDate: "desc" },
        include: {
          intake: { select: { name: true } },
          _count: { select: { enrolments: true } },
        },
      },
    },
  })
  if (!c) return null
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    pathway: c.pathway,
    credits: c.credits,
    units: c.units as string[],
    status: toStatus[c.status],
    programmeId: c.programmeId,
    programme: programmeView(c.programme),
    batches: c.batches.map((b) => ({
      id: b.id,
      code: b.code,
      intake: b.intake.name,
      mode: modeLabel[b.mode],
      students: b._count.enrolments,
      capacity: b.capacity,
      status: batchStatusLabel[b.status],
    })),
  }
}

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Enter the ${label}.`).max(max)

export const programmeSchema = z.object({
  level: z.coerce
    .number("Enter the level as a number, e.g. 4.")
    .int("Enter the level as a whole number, e.g. 4.")
    .min(1, "Enter the level.")
    .max(9, "Levels go up to 9."),
  name: text("name", 120),
  short: text("short name", 30),
  equivalent: z.string().trim().max(120),
  durationMonths: z.coerce
    .number("Enter the duration in months.")
    .int("Enter whole months.")
    .min(1, "Enter the duration in months.")
    .max(120, "Up to 120 months."),
  progression: z.string().trim().max(160),
})

export const courseSchema = z.object({
  code: text("course code", 20).toUpperCase(),
  name: text("course name", 160),
  programmeId: z.string().min(1, "Choose a programme."),
  pathway: text("pathway", 80),
  credits: z.coerce
    .number("Enter the credits.")
    .int("Enter whole credits.")
    .min(1, "Enter the credits (at least 1).")
    .max(999, "Up to 999 credits."),
  /** One unit title per line. */
  units: z.string().transform((s) =>
    s
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean),
  ),
  status: z.enum(["Draft", "Active", "Archived"]),
})

const withId = { id: z.string().min(1) }
export const programmeUpdateSchema = programmeSchema.extend(withId)
export const courseUpdateSchema = courseSchema.extend(withId)
const deleteSchema = z.object(withId)

const write = {
  module: "core" as const,
  permission: { module: "courses" as const, level: "full" as const },
}

export function createProgrammeFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: programmeSchema,
      audit: (input, p) => ({
        action: "create",
        module: "courses",
        recordType: "programme",
        recordId: p.id,
        summary: `Programme added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      await assertProgrammeNameFree(tx, input.name)
      return tx.programme.create({
        data: { tenantId: ctx.tenantId, ...programmeData(input) },
        select: { id: true },
      })
    },
    raw,
  )
}

type Tx = Parameters<Parameters<typeof runAction>[2]>[0]["tx"]

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

function programmeData(input: z.infer<typeof programmeSchema>) {
  return {
    level: input.level,
    name: input.name,
    shortName: input.short,
    equivalent: input.equivalent,
    duration: `${input.durationMonths} month${input.durationMonths === 1 ? "" : "s"}`,
    progression: input.progression,
  }
}

async function assertProgrammeNameFree(tx: Tx, name: string, id?: string) {
  const taken = await tx.programme.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(id && { id: { not: id } }),
    },
    select: { id: true },
  })
  if (taken)
    throw fieldError("name", "A programme with this name already exists.")
}

export function createCourseFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: courseSchema,
      audit: (input, c) => ({
        action: "create",
        module: "courses",
        recordType: "course",
        recordId: c.id,
        summary: `Course added: ${input.code} ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      await assertCourseInput(tx, input)
      return tx.course.create({
        data: { tenantId: ctx.tenantId, ...courseData(input) },
        select: { id: true },
      })
    },
    raw,
  )
}

function courseData(input: z.infer<typeof courseSchema>) {
  return {
    code: input.code,
    name: input.name,
    programmeId: input.programmeId,
    pathway: input.pathway,
    credits: input.credits,
    units: input.units,
    status: fromStatus[input.status],
  }
}

async function assertCourseInput(
  tx: Tx,
  input: z.infer<typeof courseSchema>,
  id?: string,
) {
  const [programme, taken] = await Promise.all([
    tx.programme.findFirst({
      where: { id: input.programmeId },
      select: { id: true },
    }),
    tx.course.findFirst({
      where: {
        code: { equals: input.code, mode: "insensitive" },
        ...(id && { id: { not: id } }),
      },
      select: { id: true },
    }),
  ])
  if (!programme) throw fieldError("programmeId", "Choose a programme.")
  if (taken) throw fieldError("code", "This course code is already used.")
}

export function updateProgrammeFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: programmeUpdateSchema,
      audit: (input) => ({
        action: "update",
        module: "courses",
        recordType: "programme",
        recordId: input.id,
        summary: `Programme updated: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const found = await tx.programme.findFirst({
        where: { id: input.id },
        select: { id: true },
      })
      if (!found) throw new ActionError("This programme no longer exists.")
      await assertProgrammeNameFree(tx, input.name, input.id)
      return tx.programme.update({
        where: { id: input.id },
        data: programmeData(input),
        select: { id: true },
      })
    },
    raw,
  )
}

/** Deletes a programme that has no courses; one with courses stays. */
export function deleteProgrammeFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteSchema,
      audit: (input, r: { id: string; name: string }) => ({
        action: "delete",
        module: "courses",
        recordType: "programme",
        recordId: input.id,
        summary: `Programme deleted: ${r.name}`,
      }),
    },
    async ({ tx }, input) => {
      const p = await tx.programme.findFirst({
        where: { id: input.id },
        select: { id: true, name: true, _count: { select: { courses: true } } },
      })
      if (!p) throw new ActionError("This programme no longer exists.")
      if (p._count.courses)
        throw new ActionError(
          `This programme has ${p._count.courses} course${p._count.courses === 1 ? "" : "s"}. Delete or move them first.`,
        )
      await tx.gradeRule.deleteMany({ where: { programmeId: p.id } })
      await tx.programme.delete({ where: { id: p.id } })
      return { id: p.id, name: p.name }
    },
    raw,
  )
}

export function updateCourseFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: courseUpdateSchema,
      audit: (input, r: { id: string; renamed: string }) => ({
        action: "update",
        module: "courses",
        recordType: "course",
        recordId: input.id,
        summary:
          `Course updated: ${input.code} ${input.name}${r.renamed}`.slice(
            0,
            250,
          ),
      }),
    },
    async ({ tx }, input) => {
      const found = await tx.course.findFirst({
        where: { id: input.id },
        select: { id: true, units: true },
      })
      if (!found) throw new ActionError("This course no longer exists.")
      await assertCourseInput(tx, input, input.id)
      const renames = await carryUnitWork(
        tx,
        input.id,
        found.units as string[],
        input.units,
      )
      await tx.course.update({
        where: { id: input.id },
        data: courseData(input),
      })
      return {
        id: input.id,
        renamed: renames
          .map((r) => `; unit “${r.from}” is now “${r.to}”`)
          .join(""),
      }
    },
    raw,
  )
}

/**
 * Deletes a course nothing hangs on yet. Once it has batches, fee plans or
 * teaching material it stays on record: set it to Archived instead.
 */
export function deleteCourseFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteSchema,
      audit: (input, r: { id: string; name: string }) => ({
        action: "delete",
        module: "courses",
        recordType: "course",
        recordId: input.id,
        summary: `Course deleted: ${r.name}`,
      }),
    },
    async ({ tx }, input) => {
      const c = await tx.course.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          code: true,
          name: true,
          _count: {
            select: {
              batches: true,
              feePlans: true,
              lessons: true,
              materials: true,
              questions: true,
            },
          },
        },
      })
      if (!c) throw new ActionError("This course no longer exists.")
      const n = c._count
      const used = [
        n.batches && `${n.batches} batch${n.batches === 1 ? "" : "es"}`,
        n.feePlans && `${n.feePlans} fee plan${n.feePlans === 1 ? "" : "s"}`,
        n.lessons + n.materials + n.questions && "lessons or questions",
      ].filter(Boolean)
      if (used.length)
        throw new ActionError(
          `This course has ${used.join(", ")}. Set it to Archived instead of deleting it.`,
        )
      await tx.course.delete({ where: { id: c.id } })
      return { id: c.id, name: `${c.code} ${c.name}` }
    },
    raw,
  )
}
