import "server-only"
import { z } from "zod"
import type {
  ExamStatus as DbExamStatus,
  ExamType as DbExamType,
  ResultStatus as DbResultStatus,
} from "@/generated/prisma/enums"
import type { ExamStatus, ExamType, ResultStatus } from "@/lib/exam-rules"
import { campusClock, campusInstant, campusToday, overlaps } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo } from "@/server/guards/guards"
import { notifyExam } from "@/server/modules/comms/exam-notices"
import { resultStudents, examScope } from "./scope"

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
  /** 1 is the first sitting; more is a resit. */
  attempt: number
  status: ExamStatus
  /** On a resit shown to a student or parent: which of their own sit it. */
  forStudents?: string[]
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
  attempt: number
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
  // Once it has started, a scheduled exam is waiting for its marks.
  const now = campusClock(new Date())
  const started = `${iso(e.date)} ${e.startTime}` <= `${now.date} ${now.time}`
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
    attempt: e.attempt,
    status:
      e.status === "SCHEDULED" && started
        ? "Marking"
        : examStatusFromDb[e.status],
  }
}

/** Students of a batch who still need to pass a unit before this attempt. */
export async function resitStudentIds(
  db: Context["db"] | TenantTx,
  e: { batchId: string; unit: string; attempt: number },
): Promise<string[]> {
  const rows = await db.result.findMany({
    where: {
      sheet: {
        batchId: e.batchId,
        unit: e.unit,
        attempt: { lt: e.attempt },
        status: "PUBLISHED",
      },
      student: { enrolments: { some: { ...seated, batchId: e.batchId } } },
    },
    select: { studentId: true, passing: true },
  })
  const passed = new Set(rows.filter((r) => r.passing).map((r) => r.studentId))
  return [...new Set(rows.map((r) => r.studentId))].filter(
    (id) => !passed.has(id),
  )
}

/** Exam rows with a resit's candidates counted (not the whole batch). */
export async function examRows(
  ctx: Context,
  exams: ExamWithParts[],
): Promise<ExamRow[]> {
  const role = ctx.viewer?.role
  const own =
    (role === "student" || role === "parent") &&
    exams.some((e) => e.attempt > 1)
      ? ((await resultStudents(ctx)) ?? [])
      : null
  const rows = await Promise.all(
    exams.map(async (e): Promise<ExamRow | null> => {
      const row = examRow(e)
      if (e.attempt < 2) return row
      const ids = await resitStudentIds(ctx.db, e)
      if (!own) return { ...row, candidates: ids.length }
      const mine = ids.filter((id) => own.includes(id))
      return mine.length
        ? { ...row, candidates: ids.length, forStudents: mine }
        : null
    }),
  )
  return rows.filter((r) => r !== null)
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
  return examRows(ctx, rows)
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
  /** Seats, or null for an online room (no limit). */
  rooms: { id: string; name: string; seats: number | null }[]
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
      select: { id: true, name: true, capacity: true, type: true },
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
    rooms: rooms.map((r) => ({
      id: r.id,
      name: r.name,
      seats: r.type === "ONLINE" ? null : r.capacity,
    })),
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
  /** Whether the viewer enters its marks: their batch, not only invigilating. */
  ownBatch: boolean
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
    where: { batchId: e.batchId, unit: e.unit, attempt: e.attempt },
    select: { id: true, status: true },
  })
  const resit = e.attempt > 1 ? new Set(await resitStudentIds(ctx.db, e)) : null
  const seats = e.batch.enrolments.filter(
    ({ student }) => !resit || resit.has(student.id),
  )
  const scope = await examScope(ctx)
  const markOf = new Map(e.marks.map((m) => [m.studentId, m]))
  return {
    ...examRow(e),
    candidates: seats.length,
    ownBatch: !scope || scope.includes(e.batchId),
    course: e.batch.course.name,
    candidatesList: seats.map(({ student: s }) => {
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
  /** A new sitting for the students who did not pass the last one. */
  resit: z.boolean().default(false),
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

type SavedExam = {
  id: string
  created: boolean
  title: string
  /** What people are told changed, or null when nothing they need. */
  change: string | null
}

export async function saveExamFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: examSchema,
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input, r: SavedExam) => ({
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
      if (
        existing &&
        existing.attempt > 1 &&
        (existing.batchId !== input.batchId || existing.unit !== input.unit)
      )
        throw new ActionError("A resit stays with its batch and unit.")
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
      const attempt =
        existing?.attempt ?? (await attemptFor(tx, input, batch.code))
      if (existing && existing.attempt === 1) {
        const twin = await tx.exam.findFirst({
          where: {
            batchId: input.batchId,
            unit: input.unit,
            attempt: 1,
            status: { not: "CANCELLED" },
            id: { not: existing.id },
          },
        })
        if (twin)
          throw new ActionError(
            `${batch.code} already has an exam for ${input.unit}.`,
          )
      }
      await assertSeats(tx, input, attempt)
      await assertNoClash(tx, input)

      const title =
        `Unit ${unitNo}: ${input.unit}${attempt > 1 ? " (resit)" : ""}`.slice(
          0,
          160,
        )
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
        attempt,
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
      const moved =
        !existing ||
        iso(existing.date) !== input.date ||
        existing.startTime !== input.start ||
        existing.endTime !== input.end ||
        existing.roomId !== input.roomId
      return {
        id: exam.id,
        created: !existing,
        title: `${batch.code} ${title}`,
        change: !moved ? null : existing ? "moved" : "scheduled",
      }
    },
    raw,
  )
  if (
    result.ok &&
    result.data.change &&
    (raw as { date: string }).date >= campusToday()
  )
    await notifyExam(
      ctx,
      result.data.id,
      result.data.change as "moved" | "scheduled",
    )
  return result
}

/** Which attempt a new exam is; refuses a second sitting nobody needs. */
async function attemptFor(
  tx: TenantTx,
  input: ExamInput,
  code: string,
): Promise<number> {
  const last = await tx.exam.findFirst({
    where: {
      batchId: input.batchId,
      unit: input.unit,
      status: { not: "CANCELLED" },
    },
    orderBy: { attempt: "desc" },
    select: { attempt: true },
  })
  if (!last) {
    if (input.resit)
      throw new ActionError(`${code} has not sat ${input.unit} yet.`)
    return 1
  }
  if (!input.resit)
    throw new ActionError(`${code} already has an exam for ${input.unit}.`)
  const sheet = await tx.resultSheet.findFirst({
    where: {
      batchId: input.batchId,
      unit: input.unit,
      attempt: last.attempt,
    },
    select: { status: true },
  })
  if (sheet?.status !== "PUBLISHED")
    throw new ActionError(
      "Publish the last exam's results before planning a resit.",
    )
  const attempt = last.attempt + 1
  const need = await resitStudentIds(tx, {
    batchId: input.batchId,
    unit: input.unit,
    attempt,
  })
  if (!need.length)
    throw new ActionError("Everyone passed this unit; no resit is needed.")
  return attempt
}

/** Throws when the room has fewer seats than the exam has candidates. */
async function assertSeats(tx: TenantTx, input: ExamInput, attempt: number) {
  const room = await tx.room.findFirst({
    where: { id: input.roomId },
    select: { name: true, capacity: true, type: true },
  })
  if (!room) throw new ActionError("This room no longer exists.")
  if (room.type === "ONLINE") return
  const candidates =
    attempt > 1
      ? (await resitStudentIds(tx, { ...input, attempt })).length
      : await tx.enrolment.count({
          where: { ...seated, batchId: input.batchId },
        })
  if (candidates > room.capacity)
    throw new ActionError(
      `${room.name} seats ${room.capacity}, but ${candidates} students sit this exam.`,
    )
}

export async function cancelExamFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        reason: z.string().trim().min(5, "Say why.").max(255),
      }),
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input, r: { id: string; title: string }) => ({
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
        where: { batchId: e.batchId, unit: e.unit, attempt: e.attempt },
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
      return { id: e.id, title: `${e.batch.code} ${e.title}` }
    },
    raw,
  )
  if (result.ok) {
    const reason = (raw as { reason: string }).reason.trim()
    await notifyExam(ctx, result.data.id, "cancelled", reason)
  }
  return result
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
