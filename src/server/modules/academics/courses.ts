import "server-only"
import { z } from "zod"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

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
    progression: p.progression,
  }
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
  duration: z.string().trim().max(40),
  progression: z.string().trim().max(160),
})

export const courseSchema = z.object({
  code: text("course code", 20).toUpperCase(),
  name: text("course name", 160),
  programmeId: z.string().min(1, "Choose a programme."),
  pathway: text("pathway", 80),
  credits: z.coerce.number().int().min(0).max(999),
  /** One unit title per line. */
  units: z.string().transform((s) =>
    s
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean),
  ),
  status: z.enum(["Draft", "Active"]),
})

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
    async ({ tx }, input) =>
      tx.programme.create({
        data: {
          tenantId: ctx.tenantId,
          level: input.level,
          name: input.name,
          shortName: input.short,
          equivalent: input.equivalent,
          duration: input.duration,
          progression: input.progression,
        },
        select: { id: true },
      }),
    raw,
  )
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
      const programme = await tx.programme.findFirst({
        where: { id: input.programmeId },
        select: { id: true },
      })
      if (!programme)
        throw new ActionError("Choose a programme.", {
          programmeId: ["Choose a programme."],
        })
      const taken = await tx.course.findFirst({
        where: { code: input.code },
        select: { id: true },
      })
      if (taken)
        throw new ActionError("This course code is already used.", {
          code: ["This course code is already used."],
        })
      return tx.course.create({
        data: {
          tenantId: ctx.tenantId,
          code: input.code,
          name: input.name,
          programmeId: input.programmeId,
          pathway: input.pathway,
          credits: input.credits,
          units: input.units,
          status: fromStatus[input.status],
        },
        select: { id: true },
      })
    },
    raw,
  )
}
