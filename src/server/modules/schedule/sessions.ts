import "server-only"
import { z } from "zod"
import {
  findClashes,
  timesInOrder,
  weekdayFor,
  type Mark,
  type SlotLike,
} from "@/lib/schedule-rules"
import { meetingLink } from "@/lib/meeting-link"
import { trainerPermissions, type TrainerPermissionKey } from "@/lib/rbac"
import { addDays, campusClock, campusInstant, formatDate } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo } from "@/server/guards/guards"
import { notifyClassChange } from "@/server/modules/comms/notifications"
import { coverOf, coverWhere, myCover, type Cover } from "./cover"
import { ownBatchIds } from "./scope"

// Class sessions: the classes made from timetable slots. Lists for a date
// range, one class with its roster, and cancel / reschedule / notes. A
// trainer acts only on their own batches, and only when their switch allows
// it. Permission row: "timetable".

export type SessionStatusLabel =
  "Scheduled" | "Live" | "Completed" | "Cancelled"
const markLabel = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
  EXCUSED: "Excused",
} as const

export type SessionView = {
  id: string
  batchId: string
  batch: string
  course: string
  /** Campus date and times. */
  date: string
  start: string
  end: string
  room: string
  roomId: string | null
  roomOnline: boolean
  joinUrl: string | null
  trainerIds: string[]
  trainers: string[]
  topic: string
  status: SessionStatusLabel
  cancelReason: string | null
  /** "Mon 21 Sep 09:00" in campus time when the class was moved. */
  rescheduledFrom: string | null
  recordingUrl: string | null
  notes: string | null
  marked: number
  /** Students holding a place on the batch. */
  students: number
  /** The trainer on leave whose class the viewer covers. */
  coverFor: string | null
}

const include = {
  room: { select: { name: true, type: true, joinUrl: true } },
  batch: {
    select: {
      code: true,
      course: { select: { name: true } },
      trainers: {
        orderBy: { isMain: "desc" as const },
        select: { trainerId: true, trainer: { select: { name: true } } },
      },
      _count: {
        select: {
          enrolments: { where: { status: { not: "CANCELLED" as const } } },
        },
      },
    },
  },
  _count: { select: { attendance: true } },
}

type Row = {
  id: string
  batchId: string
  roomId: string | null
  startsAt: Date
  endsAt: Date
  topic: string
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED"
  joinUrl: string | null
  recordingUrl: string | null
  notes: string | null
  cancelReason: string | null
  rescheduledFrom: Date | null
  room: {
    name: string
    type: "PHYSICAL" | "ONLINE"
    joinUrl: string | null
  } | null
  batch: {
    code: string
    course: { name: string }
    trainers: { trainerId: string; trainer: { name: string } }[]
    _count: { enrolments: number }
  }
  _count: { attendance: number }
}

/**
 * A class is "Live" during its time and "Completed" once it has ended. Saving
 * attendance stores COMPLETED (trainer hours count it), but the class stays
 * "Live" until its end so latecomers keep the join link.
 */
function statusOf(r: Row, now: Date): SessionStatusLabel {
  if (r.status === "CANCELLED") return "Cancelled"
  if (r.endsAt <= now) return "Completed"
  if (r.status === "LIVE" || r.startsAt <= now) return "Live"
  if (r.status === "COMPLETED") return "Completed"
  return "Scheduled"
}

function toView(r: Row, now: Date): SessionView {
  const start = campusClock(r.startsAt)
  const moved = r.rescheduledFrom && campusClock(r.rescheduledFrom)
  return {
    id: r.id,
    batchId: r.batchId,
    batch: r.batch.code,
    course: r.batch.course.name,
    date: start.date,
    start: start.time,
    end: campusClock(r.endsAt).time,
    room: r.room?.name ?? "No room",
    roomId: r.roomId,
    roomOnline: r.room?.type === "ONLINE",
    joinUrl: r.joinUrl ?? r.room?.joinUrl ?? null,
    trainerIds: r.batch.trainers.map((t) => t.trainerId),
    trainers: r.batch.trainers.map((t) => t.trainer.name),
    topic: r.topic || `${r.batch.code} class`,
    status: statusOf(r, now),
    cancelReason: r.cancelReason,
    rescheduledFrom: moved ? `${moved.date} ${moved.time}` : null,
    recordingUrl: r.recordingUrl,
    notes: r.notes,
    marked: r._count.attendance,
    students: r.batch._count.enrolments,
    coverFor: null,
  }
}

/**
 * The classes the viewer may see: every one, their own batches', and for a
 * trainer those they cover for someone on leave.
 */
async function visible(ctx: Context) {
  const scope = await ownBatchIds(ctx, "timetable")
  if (!scope) return { where: {}, coverFor: () => null }
  const covers: Cover[] = await myCover(ctx)
  return {
    where: { OR: [{ batchId: { in: scope } }, ...coverWhere(covers)] },
    coverFor: (r: Row) =>
      scope.includes(r.batchId) ? null : (coverOf(covers, r)?.name ?? null),
  }
}

/** Classes from one campus date to another (inclusive), in time order. */
export async function listSessions(
  ctx: Context,
  filter: { from: string; to: string },
): Promise<SessionView[]> {
  const mine = await visible(ctx)
  const rows = await ctx.db.classSession.findMany({
    where: {
      ...mine.where,
      startsAt: {
        gte: campusInstant(filter.from, "00:00"),
        lt: campusInstant(addDays(filter.to, 1), "00:00"),
      },
    },
    orderBy: { startsAt: "asc" },
    include,
  })
  const now = new Date()
  return rows.map((r) => ({ ...toView(r, now), coverFor: mine.coverFor(r) }))
}

export type RosterRow = {
  studentId: string
  studentNo: string
  name: string
  mark: Mark | null
}

/** Students on a class's roster: seated in the batch and enrolled by the class day. */
export async function roster(
  db: Context["db"] | TenantTx,
  sessionId: string,
  batchId: string,
  startsAt: Date,
): Promise<RosterRow[]> {
  const [enrolled, marks] = await Promise.all([
    db.enrolment.findMany({
      where: {
        batchId,
        status: { not: "CANCELLED" },
        enrolledOn: {
          lt: campusInstant(addDays(campusClock(startsAt).date, 1), "00:00"),
        },
      },
      orderBy: { student: { name: "asc" } },
      select: {
        student: { select: { id: true, studentNo: true, name: true } },
      },
    }),
    db.attendance.findMany({
      where: { sessionId },
      select: { studentId: true, mark: true },
    }),
  ])
  const byStudent = new Map(marks.map((m) => [m.studentId, markLabel[m.mark]]))
  return enrolled.map(({ student: s }): RosterRow => ({
    studentId: s.id,
    studentNo: s.studentNo,
    name: s.name,
    mark: byStudent.get(s.id) ?? null,
  }))
}

export type SessionDetail = SessionView & {
  roster: RosterRow[]
  /** Hours since the class ended (negative before it ends). */
  hoursSinceEnd: number
}

/** One class with its roster; null when it does not exist or is outside the viewer's batches. */
export async function getSession(
  ctx: Context,
  id: string,
): Promise<SessionDetail | null> {
  const mine = await visible(ctx)
  const row = await ctx.db.classSession.findFirst({
    where: { id, ...mine.where },
    include,
  })
  if (!row) return null
  return {
    ...toView(row, new Date()),
    coverFor: mine.coverFor(row),
    hoursSinceEnd: (Date.now() - row.endsAt.getTime()) / 3_600_000,
    roster: await roster(ctx.db, row.id, row.batchId, row.startsAt),
  }
}

/**
 * Admins with full timetable access pass. A trainer passes only for a batch
 * they teach and only while their switch (`switchKey`) is on. With `startsAt`,
 * covering that class for someone on leave counts as teaching it.
 */
export async function assertTeachesBatch(
  ctx: Context,
  batchId: string,
  switchKey: TrainerPermissionKey,
  module: "timetable" | "attendance" = "timetable",
  startsAt?: Date,
) {
  if (await canDo(ctx, module, "full")) return
  const viewer = ctx.viewer
  if (viewer?.role !== "trainer") throw new AccessError("FORBIDDEN")
  const [teaches, saved] = await Promise.all([
    ctx.db.batchTrainer.findFirst({
      where: { batchId, trainer: { userId: viewer.membershipId } },
      select: { batchId: true },
    }),
    ctx.db.userSwitch.findFirst({
      where: { userId: viewer.membershipId, key: switchKey },
      select: { enabled: true },
    }),
  ])
  const on =
    saved?.enabled ??
    trainerPermissions.find((p) => p.key === switchKey)!.default
  const mine =
    !!teaches ||
    (!!startsAt && !!coverOf(await myCover(ctx), { batchId, startsAt }))
  if (!mine || !on) throw new AccessError("FORBIDDEN")
}

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

/** Any viewer with timetable access may try; `assertTeachesBatch` decides. */
const act = {
  module: "core" as const,
  permission: { module: "timetable" as const, level: "view" as const },
}

async function loadForChange(tx: TenantTx, sessionId: string) {
  const s = await tx.classSession.findFirst({
    where: { id: sessionId },
    select: {
      id: true,
      batchId: true,
      roomId: true,
      slotId: true,
      joinUrl: true,
      startsAt: true,
      endsAt: true,
      status: true,
      batch: { select: { code: true } },
    },
  })
  if (!s) throw new ActionError("This class no longer exists.")
  return s
}

const label = (s: { batch: { code: string }; startsAt: Date }) => {
  const at = campusClock(s.startsAt)
  return `${s.batch.code} ${at.date} ${at.time}`
}

/**
 * What a class would clash with at this time (room, trainer or batch busy
 * with another class), or null.
 */
async function clashAt(
  tx: TenantTx,
  sessionId: string,
  at: { date: string; start: string; end: string },
): Promise<string | null> {
  const day = weekdayFor(at.date)
  const others = await tx.classSession.findMany({
    where: {
      id: { not: sessionId },
      status: { not: "CANCELLED" },
      startsAt: {
        gte: campusInstant(at.date, "00:00"),
        lt: campusInstant(at.date, "24:00"),
      },
    },
    include,
  })
  const like = (r: Row, start: string, end: string): SlotLike => ({
    id: r.id,
    batchId: r.batchId,
    day,
    start,
    end,
    roomId: r.roomId,
    roomName: r.room?.name ?? "No room",
    roomOnline: r.room?.type === "ONLINE",
    trainerIds: r.batch.trainers.map((t) => t.trainerId),
    trainers: r.batch.trainers.map((t) => t.trainer.name),
    label: `${r.batch.code} · ${at.date} ${start}–${end}`,
  })
  const me = await tx.classSession.findFirstOrThrow({
    where: { id: sessionId },
    include,
  })
  const clashes = findClashes(
    like(me, at.start, at.end),
    others.map((o) =>
      like(o, campusClock(o.startsAt).time, campusClock(o.endsAt).time),
    ),
  )
  return clashes[0]?.detail ?? null
}

export const cancelSchema = z.object({
  sessionId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(5, "Give a reason (at least 5 characters).")
    .max(255),
})

export async function cancelSessionFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  const result = await runAction<
    typeof cancelSchema,
    { id: string; label: string }
  >(
    ctx,
    {
      ...act,
      input: cancelSchema,
      audit: (input, r) => ({
        action: "update",
        module: "timetable",
        recordType: "class_session",
        recordId: r.id,
        summary: `Class cancelled: ${r.label} — ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const s = await loadForChange(tx, input.sessionId)
      await assertTeachesBatch(ctx, s.batchId, "classes.schedule")
      if (s.status !== "SCHEDULED" || s.endsAt <= new Date())
        throw new ActionError(
          "Only a class that has not happened yet can be cancelled.",
        )
      await tx.classSession.update({
        where: { id: s.id },
        data: { status: "CANCELLED", cancelReason: input.reason },
      })
      return { id: s.id, label: label(s) }
    },
    raw,
  )
  if (result.ok)
    await notifyClassChange(
      ctx,
      result.data.id,
      `${result.data.label} is cancelled.`,
    )
  return result
}

/**
 * Puts a cancelled class back at its old time, when nothing else took the
 * room, trainer or batch meanwhile. A class whose time has passed can be put
 * back only with full timetable access (it took place after all).
 */
export async function restoreSessionFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  let past = false
  const input = z.object({ sessionId: z.string().min(1) })
  const result = await runAction<typeof input, { id: string; label: string }>(
    ctx,
    {
      ...act,
      input,
      audit: (_i, r) => ({
        action: "update",
        module: "timetable",
        recordType: "class_session",
        recordId: r.id,
        summary: `Cancelled class restored: ${r.label}`,
      }),
    },
    async ({ tx }, { sessionId }) => {
      const s = await loadForChange(tx, sessionId)
      await assertTeachesBatch(ctx, s.batchId, "classes.schedule")
      if (s.status !== "CANCELLED")
        throw new ActionError("This class is not cancelled.")
      past = s.endsAt <= new Date()
      if (past && !(await canDo(ctx, "timetable", "full")))
        throw new ActionError(
          "The time of this class has passed. Ask the office to restore it.",
        )
      const at = campusClock(s.startsAt)
      if (await tx.holiday.findFirst({ where: { date: new Date(at.date) } }))
        throw new ActionError("That day is a holiday.")
      const clash = await clashAt(tx, s.id, {
        date: at.date,
        start: at.time,
        end: campusClock(s.endsAt).time,
      })
      if (clash)
        throw new ActionError(`${clash} Move one of the two classes first.`)
      await tx.classSession.update({
        where: { id: s.id },
        data: { status: "SCHEDULED", cancelReason: null },
      })
      return { id: s.id, label: label(s) }
    },
    raw,
  )
  if (result.ok && !past)
    await notifyClassChange(
      ctx,
      result.data.id,
      `${result.data.label} takes place after all.`,
    )
  return result
}

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:30")

export const rescheduleSchema = z
  .object({
    sessionId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the new date."),
    start: time,
    end: time,
    reason: z
      .string()
      .trim()
      .min(5, "Give a reason (at least 5 characters).")
      .max(255),
  })
  .refine((v) => timesInOrder(v.start, v.end), {
    message: "End time must be after the start time.",
    path: ["end"],
  })

export async function rescheduleSessionFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string }>> {
  const result = await runAction<
    typeof rescheduleSchema,
    { id: string; label: string }
  >(
    ctx,
    {
      ...act,
      input: rescheduleSchema,
      audit: (input, r) => ({
        action: "update",
        module: "timetable",
        recordType: "class_session",
        recordId: r.id,
        summary: `Class moved: ${r.label} → ${input.date} ${input.start} — ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const s = await loadForChange(tx, input.sessionId)
      await assertTeachesBatch(ctx, s.batchId, "classes.schedule")
      if (s.status !== "SCHEDULED" || s.endsAt <= new Date())
        throw new ActionError(
          "Only a class that has not happened yet can be moved.",
        )
      const startsAt = campusInstant(input.date, input.start)
      if (startsAt <= new Date())
        throw fieldError("date", "Choose a time in the future.")
      if (await tx.holiday.findFirst({ where: { date: new Date(input.date) } }))
        throw fieldError("date", "That day is a holiday.")

      const clash = await clashAt(tx, s.id, input)
      if (clash) throw fieldError("start", clash)

      await tx.classSession.update({
        where: { id: s.id },
        data: {
          startsAt,
          endsAt: campusInstant(input.date, input.end),
          rescheduledFrom: s.startsAt,
        },
      })
      return { id: s.id, label: label(s) }
    },
    raw,
  )
  if (result.ok) {
    const { date, start } = rescheduleSchema.parse(raw)
    await notifyClassChange(
      ctx,
      result.data.id,
      `${result.data.label} moved to ${date} ${start}.`,
    )
  }
  return result
}

export const notesSchema = z.object({
  sessionId: z.string().min(1),
  topic: z.string().trim().max(200),
  recordingUrl: z.union([
    z.literal(""),
    z
      .url({
        protocol: /^https?$/,
        error: "Enter a full link, e.g. https://…",
      })
      .max(255),
  ]),
  notes: z.string().trim().max(5000),
})

export function saveSessionNotesFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...act,
      input: notesSchema,
      audit: (input) => ({
        action: "update",
        module: "timetable",
        recordType: "class_session",
        recordId: input.sessionId,
        summary: "Class recording / notes saved",
      }),
    },
    async ({ tx }, input) => {
      const s = await loadForChange(tx, input.sessionId)
      await assertTeachesBatch(
        ctx,
        s.batchId,
        "lessons.manage",
        "timetable",
        s.startsAt,
      )
      if (s.status === "CANCELLED")
        throw new ActionError("This class was cancelled.")
      await tx.classSession.update({
        where: { id: s.id },
        data: {
          topic: input.topic,
          recordingUrl: input.recordingUrl || null,
          notes: input.notes || null,
        },
      })
      return { id: s.id }
    },
    raw,
  )
}

export const joinLinkSchema = z.object({
  sessionId: z.string().min(1),
  joinUrl: meetingLink,
  /** Also set it on the later classes of the same weekly slot. */
  later: z.boolean().default(false),
})

/**
 * Sets or removes ("") the class's own meeting link, which comes before its
 * room's link, and tells the students about a new one.
 */
export async function saveJoinLinkFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; label: string; classes: number }>> {
  let isNew = false
  const result = await runAction<
    typeof joinLinkSchema,
    { id: string; label: string; classes: number }
  >(
    ctx,
    {
      ...act,
      input: joinLinkSchema,
      audit: (input, r) => ({
        action: "update",
        module: "timetable",
        recordType: "class_session",
        recordId: r.id,
        summary: `Class link ${input.joinUrl ? "saved" : "removed"}: ${r.label} (${r.classes} ${r.classes === 1 ? "class" : "classes"})`,
      }),
    },
    async ({ tx }, input) => {
      const s = await loadForChange(tx, input.sessionId)
      await assertTeachesBatch(
        ctx,
        s.batchId,
        "lessons.manage",
        "timetable",
        s.startsAt,
      )
      if (s.status === "CANCELLED")
        throw new ActionError("This class was cancelled.")
      if (s.endsAt <= new Date())
        throw new ActionError("This class has already ended.")
      const joinUrl = input.joinUrl || null
      isNew = !!joinUrl && joinUrl !== s.joinUrl
      await tx.classSession.update({ where: { id: s.id }, data: { joinUrl } })
      const later =
        input.later && s.slotId
          ? await tx.classSession.updateMany({
              where: {
                slotId: s.slotId,
                startsAt: { gt: s.startsAt },
                status: "SCHEDULED",
              },
              data: { joinUrl },
            })
          : { count: 0 }
      return { id: s.id, label: label(s), classes: 1 + later.count }
    },
    raw,
  )
  if (result.ok && isNew)
    await notifyClassChange(
      ctx,
      result.data.id,
      `${result.data.label} has a new online class link. Join it from Live classes.`,
      "/student/live-classes",
    )
  return result
}

export type OnlineClass = {
  id: string
  batch: string
  topic: string
  when: string
  live: boolean
  joinUrl: string | null
}

/**
 * Online classes (with a join link) in the next two weeks, at most eight;
 * `withoutLink` lists every class (at most 40), for adding links.
 */
export async function upcomingOnline(
  ctx: Context,
  { withoutLink = false } = {},
): Promise<OnlineClass[]> {
  const today = campusClock(new Date()).date
  const sessions = await listSessions(ctx, {
    from: today,
    to: addDays(today, 13),
  })
  return sessions
    .filter(
      (s) =>
        (withoutLink || s.joinUrl) &&
        (s.status === "Scheduled" || s.status === "Live"),
    )
    .slice(0, withoutLink ? 40 : 8)
    .map((s) => ({
      id: s.id,
      batch: s.batch,
      topic: s.topic,
      when: `${formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })} · ${s.start}`,
      live: s.status === "Live",
      joinUrl: s.joinUrl,
    }))
}
