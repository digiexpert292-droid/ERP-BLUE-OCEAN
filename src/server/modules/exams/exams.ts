import "server-only"
import { z } from "zod"
import type {
  ExamStatus as DbExamStatus,
  ExamType as DbExamType,
  ResultStatus as DbResultStatus,
} from "@/generated/prisma/enums"
import type { ExamStatus, ExamType, ResultStatus } from "@/lib/exam-rules"
import { campusInstant, overlaps } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo } from "@/server/guards/guards"
import { examScope } from "./scope"

// The exam schedule: one exam per batch and unit (Call 2), in a room, with
// invigilators. Room, batch and invigilator clashes with other exams are
// refused on the server as well as hinted in the form.

const seated = { status: { not: "CANCELLED" as const } }
const iso = (d: Date) => d.toISOString().slice(0, 10)
const day = (s: string) => new Date(`${s}T00:00:00Z`)

export const typeToDb = {
  Written: "WRITTEN",
  Practical: "PRACTICAL",
  Viva: "VIVA",
  Presentation: "PRESENTATION",
} as const satisfies Record<ExamType, DbExamType>
export const typeFromDb = Object.fromEntries(
  Object.entries(typeToDb).map(([k, v]) => [v, k]),
) as Record<DbExamType, ExamType>

export const examStatusFromDb: Record<DbExamStatus, ExamStatus> = {
  SCHEDULED: "Scheduled",
  MARKING: "Marking",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  CANCELLED: "Cancelled",
}

export const resultStatusFromDb: Record<DbResultStatus, ResultStatus> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending approval",
  RETURNED: "Returned",
  APPROVED: "Approved",
  PUBLISHED: "Published",
}

/** "Unit N" from the course's unit order (0 when the unit was renamed). */
export const unitNoOf = (units: unknown, unit: string) =>
  (units as string[]).indexOf(unit) + 1

export type ExamRow = {
  id: string
  batchId: string
  batch: string
  unit: string
  unitNo: number
  type: ExamType
  date: string
  start: string
  end: string
  roomId: string
  room: string
  invigilatorIds: string[]
  invigilators: string[]
  candidates: number
  maxMarks: number
  weight: number
  status: ExamStatus
}

const examInclude = {
  batch: {
    select: {
      code: true,
      course: { select: { units: true } },
      _count: { select: { enrolments: { where: seated } } },
    },
  },
  room: { select: { name: true } },
  invigilators: { select: { user: { select: { id: true, name: true } } } },
} as const

type ExamWithParts = {
  id: string
  batchId: string
  unit: string
  type: DbExamType
  date: Date
  startTime: string
  endTime: string
  roomId: string | null
  maxMarks: number
  weight: number
  status: DbExamStatus
  batch: {
    code: string
    course: { units: unknown }
    _count: { enrolments: number }
  }
  room: { name: string } | null
  invigilators: { user: { id: string; name: string } }[]
}

export function examRow(e: ExamWithParts): ExamRow {
  return {
    id: e.id,
    batchId: e.batchId,
    batch: e.batch.code,
    unit: e.unit,
    unitNo: unitNoOf(e.batch.course.units, e.unit),
    type: typeFromDb[e.type],
    date: iso(e.date),
    start: e.startTime,
    end: e.endTime,
    roomId: e.roomId ?? "",
    room: e.room?.name ?? "—",
    invigilatorIds: e.invigilators.map((i) => i.user.id),
    invigilators: e.invigilators.map((i) => i.user.name),
    candidates: e.batch._count.enrolments,
    maxMarks: e.maxMarks,
    weight: e.weight,
    status: examStatusFromDb[e.status],
  }
}

/** Exams the viewer may see: every batch for desk roles; a trainer's batches and the exams they invigilate. */
async function examWhere(ctx: Context) {
  const scope = await examScope(ctx)
  if (!scope) return {}
  const invigilating =
    ctx.viewer?.role === "trainer"
      ? { invigilators: { some: { userId: ctx.viewer.membershipId } } }
      : null
  return {
    OR: [{ batchId: { in: scope } }, ...(invigilating ? [invigilating] : [])],
  }
}

export async function listExams(ctx: Context): Promise<ExamRow[]> {
  const rows = await ctx.db.exam.findMany({
    where: await examWhere(ctx),
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    include: examInclude,
  })
  return rows.map(examRow)
}

export type BatchOption = {
  id: string
  code: string
  units: string[]
  roomId: string
  candidates: number
}

export type ExamOptions = {
  batches: BatchOption[]
  rooms: { id: string; name: string }[]
  people: { id: string; name: string }[]
  canEdit: boolean
}

/** Choices for the schedule form: running batches, rooms and staff who can invigilate. */
export async function examOptions(ctx: Context): Promise<ExamOptions> {
  const scope = await examScope(ctx)
  const [batches, rooms, people] = await Promise.all([
    ctx.db.batch.findMany({
      where: {
        status: { not: "COMPLETED" },
        ...(scope ? { id: { in: scope } } : {}),
      },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        roomId: true,
        course: { select: { units: true } },
        _count: { select: { enrolments: { where: seated } } },
      },
    }),
    ctx.db.room.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    ctx.db.user.findMany({
      where: {
        status: "ACTIVE",
        role: { key: { notIn: ["student", "parent"] } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ])
  return {
    batches: batches.map((b) => ({
      id: b.id,
      code: b.code,
      units: b.course.units as string[],
      roomId: b.roomId ?? "",
      candidates: b._count.enrolments,
    })),
    rooms,
    people,
    canEdit: await canDo(ctx, "exams", "full"),
  }
}

export type ExamCandidate = {
  studentId: string
  studentNo: string
  name: string
  marks: number | null
  absent: boolean
}

export type ExamDetail = ExamRow & {
  course: string
  candidatesList: ExamCandidate[]
  sheet: { id: string; status: ResultStatus } | null
  canEdit: boolean
}

export async function examDetail(
  ctx: Context,
  id: string,
): Promise<ExamDetail | null> {
  const e = await ctx.db.exam.findFirst({
    where: { id, ...(await examWhere(ctx)) },
    include: {
      ...examInclude,
      batch: {
        select: {
          ...examInclude.batch.select,
          course: { select: { units: true, name: true } },
          enrolments: {
            where: seated,
            orderBy: { student: { name: "asc" } },
            select: {
              student: { select: { id: true, name: true, studentNo: true } },
            },
          },
        },
      },
      marks: true,
    },
  })
  if (!e) return null
  const sheet = await ctx.db.resultSheet.findFirst({
    where: { batchId: e.batchId, unit: e.unit },
    select: { id: true, status: true },
  })
  const markOf = new Map(e.marks.map((m) => [m.studentId, m]))
  return {
    ...examRow(e),
    course: e.batch.course.name,
    candidatesList: e.batch.enrolments.map(({ student: s }) => {
      const m = markOf.get(s.id)
      return {
        studentId: s.id,
        studentNo: s.studentNo,
        name: s.name,
        marks: m?.marks != null ? Number(m.marks) : null,
        absent: m?.absent ?? false,
      }
    }),
    sheet: sheet && { id: sheet.id, status: resultStatusFromDb[sheet.status] },
    canEdit: await canDo(ctx, "exams", "full"),
  }
}

// ---------- Saves ----------

const time = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM.")

const examSchema = z.object({
  id: z.string().min(1).optional(),
  batchId: z.string().min(1, "Pick a batch."),
  unit: z.string().trim().min(1, "Pick a unit."),
  type: z.enum(["Written", "Practical", "Viva", "Presentation"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  start: time,
  end: time,
  roomId: z.string().min(1, "Pick a room."),
  invigilatorIds: z.array(z.string().min(1)).min(1, "Add an invigilator."),
  maxMarks: z.number().int().min(1).max(1000).default(100),
  weight: z.number().int().min(0).max(100).default(40),
})

type ExamInput = z.infer<typeof examSchema>

/**
 * Throws when the exam clashes with another exam, or with a class, in its
 * room, batch or invigilators (a trainer invigilating while teaching).
 */
async function assertNoClash(tx: TenantTx, input: ExamInput) {
  const same = await tx.exam.findMany({
    where: {
      date: day(input.date),
      status: { not: "CANCELLED" },
      ...(input.id ? { id: { not: input.id } } : {}),
    },
    include: {
      batch: { select: { code: true } },
      invigilators: {
        select: { userId: true, user: { select: { name: true } } },
      },
    },
  })
  for (const e of same) {
    if (!overlaps(e.startTime, e.endTime, input.start, input.end)) continue
    if (e.roomId === input.roomId)
      throw new ActionError(`The room is taken by ${e.batch.code} · ${e.unit}.`)
    if (e.batchId === input.batchId)
      throw new ActionError(`${e.batch.code} already sits ${e.unit} then.`)
    const busy = e.invigilators.find((i) =>
      input.invigilatorIds.includes(i.userId),
    )
    if (busy)
      throw new ActionError(
        `${busy.user.name} invigilates ${e.batch.code} then.`,
      )
  }

  const classes = await tx.classSession.findMany({
    where: {
      status: { not: "CANCELLED" },
      startsAt: { lt: campusInstant(input.date, input.end) },
      endsAt: { gt: campusInstant(input.date, input.start) },
      OR: [
        { roomId: input.roomId },
        { batchId: input.batchId },
        { trainer: { userId: { in: input.invigilatorIds } } },
      ],
    },
    select: {
      roomId: true,
      batchId: true,
      batch: { select: { code: true } },
      trainer: { select: { name: true } },
    },
  })
  for (const c of classes) {
    if (c.roomId === input.roomId)
      throw new ActionError(`The room has a ${c.batch.code} class then.`)
    if (c.batchId === input.batchId)
      throw new ActionError(`${c.batch.code} has a class then.`)
    throw new ActionError(`${c.trainer?.name} teaches ${c.batch.code} then.`)
  }
}

export function saveExamFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: examSchema,
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input, r: { id: string; created: boolean; title: string }) => ({
        action: r.created ? "create" : "update",
        module: "exams",
        recordType: "exam",
        recordId: r.id,
        summary: `${r.created ? "Scheduled" : "Changed"} ${r.title} on ${input.date} ${input.start}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.start >= input.end)
        throw new ActionError("The exam must end after it starts.")
      const batch = await tx.batch.findFirst({
        where: { id: input.batchId },
        select: {
          code: true,
          startDate: true,
          endDate: true,
          course: { select: { units: true } },
        },
      })
      if (!batch) throw new ActionError("This batch no longer exists.")
      const unitNo = unitNoOf(batch.course.units, input.unit)
      if (!unitNo) throw new ActionError("Pick one of the course's units.")
      if (input.date < iso(batch.startDate) || input.date > iso(batch.endDate))
        throw new ActionError("The date is outside the batch's dates.")
      const people = await tx.user.count({
        where: { id: { in: input.invigilatorIds }, status: "ACTIVE" },
      })
      if (people !== new Set(input.invigilatorIds).size)
        throw new ActionError("Pick invigilators from the staff list.")

      const existing = input.id
        ? await tx.exam.findFirst({
            where: { id: input.id },
            include: { _count: { select: { marks: true } } },
          })
        : null
      if (input.id && !existing)
        throw new ActionError("This exam no longer exists.")
      if (existing?.status === "CANCELLED")
        throw new ActionError("A cancelled exam cannot be changed.")
      if (
        existing?._count.marks &&
        (existing.batchId !== input.batchId ||
          existing.unit !== input.unit ||
          existing.maxMarks !== input.maxMarks ||
          existing.weight !== input.weight ||
          existing.type !== typeToDb[input.type])
      )
        throw new ActionError(
          "Marks are in: only the date, time, room and invigilators can change.",
        )
      const twin = await tx.exam.findFirst({
        where: {
          batchId: input.batchId,
          unit: input.unit,
          status: { not: "CANCELLED" },
          ...(input.id ? { id: { not: input.id } } : {}),
        },
      })
      if (twin)
        throw new ActionError(
          `${batch.code} already has an exam for ${input.unit}.`,
        )
      await assertNoClash(tx, input)

      const title = `Unit ${unitNo}: ${input.unit}`
      const data = {
        batchId: input.batchId,
        unit: input.unit,
        title,
        type: typeToDb[input.type],
        date: day(input.date),
        startTime: input.start,
        endTime: input.end,
        roomId: input.roomId,
        maxMarks: input.maxMarks,
        weight: input.weight,
      }
      const exam = existing
        ? await tx.exam.update({ where: { id: existing.id }, data })
        : await tx.exam.create({
            data: {
              ...data,
              tenantId: ctx.tenantId,
              createdById: ctx.viewer!.membershipId,
            },
          })
      await tx.examInvigilator.deleteMany({ where: { examId: exam.id } })
      await tx.examInvigilator.createMany({
        data: [...new Set(input.invigilatorIds)].map((userId) => ({
          tenantId: ctx.tenantId,
          examId: exam.id,
          userId,
        })),
      })
      return {
        id: exam.id,
        created: !existing,
        title: `${batch.code} ${title}`,
      }
    },
    raw,
  )
}

export function cancelExamFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        reason: z.string().trim().min(5, "Say why.").max(255),
      }),
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "exams",
        recordType: "exam",
        recordId: input.id,
        summary: `Cancelled ${r.title}: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const e = await tx.exam.findFirst({
        where: { id: input.id },
        include: { batch: { select: { code: true } } },
      })
      if (!e) throw new ActionError("This exam no longer exists.")
      if (e.status === "CANCELLED")
        throw new ActionError("This exam is already cancelled.")
      const sheet = await tx.resultSheet.findFirst({
        where: { batchId: e.batchId, unit: e.unit },
        select: { status: true },
      })
      if (sheet && sheet.status !== "DRAFT")
        throw new ActionError(
          "Results for this exam have been sent; it cannot be cancelled.",
        )
      await tx.exam.update({
        where: { id: e.id },
        data: { status: "CANCELLED" },
      })
      return { title: `${e.batch.code} ${e.title}` }
    },
    raw,
  )
}

/** Result sheets in scope waiting for approval (for the schedule's headline). */
export async function pendingResultCount(ctx: Context): Promise<number> {
  const scope = await examScope(ctx)
  return ctx.db.resultSheet.count({
    where: {
      status: "PENDING_APPROVAL",
      ...(scope ? { batchId: { in: scope } } : {}),
    },
  })
}
