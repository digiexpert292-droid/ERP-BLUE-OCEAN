import "server-only"
import { format } from "date-fns"
import { z } from "zod"
import {
  batchStatusOn,
  datesInOrder,
  intakeStatusOn,
  type BatchStatusLabel,
  type IntakeStatusLabel,
} from "@/lib/academic-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// Intakes (Spring / Fall admission rounds) and batches (one class group of a
// course in an intake). Status comes from the dates (src/lib/academic-rules).
// Permission row: "courses" (Courses & batches).

export type StudyModeLabel = "Full-time" | "Part-time" | "Blended"

const toMode = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const
const fromMode = {
  "Full-time": "FULL_TIME",
  "Part-time": "PART_TIME",
  Blended: "BLENDED",
} as const
const fromBatchStatus = {
  Upcoming: "UPCOMING",
  Running: "RUNNING",
  Completed: "COMPLETED",
} as const
const studentStatus = {
  ENROLLED: "Enrolled",
  ACTIVE: "Active",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  WITHDRAWN: "Withdrawn",
} as const
const weekday = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
} as const

/** Database dates are calendar days stored at UTC midnight. */
const isoDay = (d: Date) => d.toISOString().slice(0, 10)
/** "21 Sep 2026", the format used across the app. */
const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )

export type IntakeView = {
  id: string
  name: string
  start: string
  end: string
  status: IntakeStatusLabel
  batches: number
  students: number
}

export type BatchListRow = {
  id: string
  code: string
  course: string
  intake: string
  mode: StudyModeLabel
  trainers: string
  students: number
  capacity: number
  room: string
  start: string
  status: BatchStatusLabel
}

export type BatchDetail = {
  id: string
  code: string
  course: { id: string; name: string }
  intake: string
  start: string
  end: string
  mode: StudyModeLabel
  capacity: number
  status: BatchStatusLabel
  room: { name: string; type: "Physical" | "Online" } | null
  trainers: { id: string; name: string; subjects: string; isMain: boolean }[]
  roster: {
    id: string
    studentNo: string
    name: string
    phone: string
    status: string
  }[]
  slots: { id: string; day: string; start: string; end: string; room: string }[]
}

/** Enrolments that hold a seat (a cancelled one frees it). */
const seated = { status: { not: "CANCELLED" as const } }

export async function listIntakes(ctx: Context): Promise<IntakeView[]> {
  await requirePermission(ctx, "courses", "view")
  const today = campusToday()
  const rows = await ctx.db.intake.findMany({
    orderBy: { startDate: "asc" },
    include: {
      batches: {
        select: { _count: { select: { enrolments: { where: seated } } } },
      },
    },
  })
  return rows.map((i) => ({
    id: i.id,
    name: i.name,
    start: dayLabel(i.startDate),
    end: dayLabel(i.endDate),
    status: intakeStatusOn(
      isoDay(i.startDate),
      isoDay(i.endDate),
      i.isOpen,
      today,
    ),
    batches: i.batches.length,
    students: i.batches.reduce((n, b) => n + b._count.enrolments, 0),
  }))
}

export async function listBatches(ctx: Context): Promise<BatchListRow[]> {
  await requirePermission(ctx, "courses", "view")
  const today = campusToday()
  const rows = await ctx.db.batch.findMany({
    orderBy: [{ startDate: "desc" }, { code: "asc" }],
    include: {
      course: { select: { name: true } },
      intake: { select: { name: true } },
      room: { select: { name: true } },
      trainers: {
        orderBy: { isMain: "desc" },
        select: { trainer: { select: { name: true } } },
      },
      _count: { select: { enrolments: { where: seated } } },
    },
  })
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    course: b.course.name,
    intake: b.intake.name,
    mode: toMode[b.mode],
    trainers: b.trainers.map((t) => t.trainer.name).join(", "),
    students: b._count.enrolments,
    capacity: b.capacity,
    room: b.room?.name ?? "—",
    start: dayLabel(b.startDate),
    status: batchStatusOn(isoDay(b.startDate), isoDay(b.endDate), today),
  }))
}

export async function getBatch(
  ctx: Context,
  id: string,
): Promise<BatchDetail | null> {
  await requirePermission(ctx, "courses", "view")
  const b = await ctx.db.batch.findFirst({
    where: { id },
    include: {
      course: { select: { id: true, name: true } },
      intake: { select: { name: true } },
      room: { select: { name: true, type: true } },
      trainers: {
        orderBy: { isMain: "desc" },
        select: {
          isMain: true,
          trainer: { select: { id: true, name: true, subjects: true } },
        },
      },
      enrolments: {
        where: seated,
        orderBy: { student: { name: "asc" } },
        select: {
          student: {
            select: {
              id: true,
              studentNo: true,
              name: true,
              phone: true,
              status: true,
            },
          },
        },
      },
      slots: {
        orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
        include: { room: { select: { name: true } } },
      },
    },
  })
  if (!b) return null
  return {
    id: b.id,
    code: b.code,
    course: b.course,
    intake: b.intake.name,
    start: dayLabel(b.startDate),
    end: dayLabel(b.endDate),
    mode: toMode[b.mode],
    capacity: b.capacity,
    status: batchStatusOn(
      isoDay(b.startDate),
      isoDay(b.endDate),
      campusToday(),
    ),
    room: b.room
      ? {
          name: b.room.name,
          type: b.room.type === "ONLINE" ? "Online" : "Physical",
        }
      : null,
    trainers: b.trainers.map((t) => ({ ...t.trainer, isMain: t.isMain })),
    roster: b.enrolments.map(({ student: s }) => ({
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      phone: s.phone,
      status: studentStatus[s.status],
    })),
    slots: b.slots.map((s) => ({
      id: s.id,
      day: weekday[s.weekday],
      start: s.startTime,
      end: s.endTime,
      room: s.room?.name ?? b.room?.name ?? "—",
    })),
  }
}

const day = (label: string) =>
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `Choose the ${label} date.`)

const datesFirst = <T extends { start: string; end: string }>(v: T) =>
  datesInOrder(v.start, v.end)
const datesMessage = {
  message: "The end date must be on or after the start date.",
  path: ["end"],
}

export const intakeSchema = z
  .object({
    name: z.string().trim().min(3, "Enter the intake name.").max(40),
    start: day("start"),
    end: day("end"),
    isOpen: z.boolean(),
  })
  .refine(datesFirst, datesMessage)

export const batchSchema = z
  .object({
    code: z.string().trim().min(2, "Enter the batch code.").max(40),
    courseId: z.string().min(1, "Choose a course."),
    intakeId: z.string().min(1, "Choose an intake."),
    /** Empty when the batch has no room yet. */
    roomId: z.string(),
    mode: z.enum(["Full-time", "Part-time", "Blended"]),
    capacity: z.coerce
      .number()
      .int()
      .min(1, "Capacity must be at least 1.")
      .max(500),
    start: day("start"),
    end: day("end"),
  })
  .refine(datesFirst, datesMessage)

const write = {
  module: "core" as const,
  permission: { module: "courses" as const, level: "full" as const },
}

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

export function createIntakeFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: intakeSchema,
      audit: (input, i) => ({
        action: "create",
        module: "courses",
        recordType: "intake",
        recordId: i.id,
        summary: `Intake added: ${input.name}`,
      }),
    },
    async ({ tx }, input) => {
      const taken = await tx.intake.findFirst({
        where: { name: { equals: input.name, mode: "insensitive" } },
        select: { id: true },
      })
      if (taken) throw fieldError("name", "This intake already exists.")
      return tx.intake.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          startDate: new Date(input.start),
          endDate: new Date(input.end),
          isOpen: input.isOpen,
        },
        select: { id: true },
      })
    },
    raw,
  )
}

export function createBatchFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: batchSchema,
      audit: (input, b) => ({
        action: "create",
        module: "courses",
        recordType: "batch",
        recordId: b.id,
        summary: `Batch added: ${input.code}`,
      }),
    },
    async ({ tx }, input) => {
      const [course, intake, room, taken] = await Promise.all([
        tx.course.findFirst({
          where: { id: input.courseId },
          select: { id: true },
        }),
        tx.intake.findFirst({
          where: { id: input.intakeId },
          select: { id: true },
        }),
        input.roomId
          ? tx.room.findFirst({
              where: { id: input.roomId },
              select: { id: true },
            })
          : null,
        tx.batch.findFirst({
          where: { code: { equals: input.code, mode: "insensitive" } },
          select: { id: true },
        }),
      ])
      if (!course) throw fieldError("courseId", "Choose a course.")
      if (!intake) throw fieldError("intakeId", "Choose an intake.")
      if (input.roomId && !room) throw fieldError("roomId", "Choose a room.")
      if (taken) throw fieldError("code", "This batch code is already used.")

      return tx.batch.create({
        data: {
          tenantId: ctx.tenantId,
          code: input.code,
          courseId: input.courseId,
          intakeId: input.intakeId,
          roomId: input.roomId || null,
          mode: fromMode[input.mode],
          capacity: input.capacity,
          startDate: new Date(input.start),
          endDate: new Date(input.end),
          status:
            fromBatchStatus[
              batchStatusOn(input.start, input.end, campusToday())
            ],
        },
        select: { id: true },
      })
    },
    raw,
  )
}
