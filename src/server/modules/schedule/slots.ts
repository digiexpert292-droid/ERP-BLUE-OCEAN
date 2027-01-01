import "server-only"
import { z } from "zod"
import {
  findClashes,
  sessionDates,
  timesInOrder,
  weekdays,
  type SlotLike,
  type Weekday,
} from "@/lib/schedule-rules"
import { campusClock, campusInstant, campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"

import { notFinished } from "@/server/modules/enrolments/enrolments"
import { inScope, ownBatchIds } from "./scope"

// Weekly timetable slots. Saving a slot creates its class sessions from today
// (or the batch start) to the batch end, skipping holidays; removing it drops
// the sessions that have not happened yet. Permission row: "timetable".

const toDay = {
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
} as const
const fromDay = Object.fromEntries(
  Object.entries(toDay).map(([k, v]) => [v, k]),
) as Record<Weekday, keyof typeof toDay>

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

export type SlotView = SlotLike & {
  id: string
  batch: string
  course: string
  room: string
  trainers: string[]
}

/** What the class box on the timetable shows besides the slot itself. */
export type SlotDetails = {
  mode: string
  intake: string
  /** The batch's first and last day, "YYYY-MM-DD". */
  from: string
  to: string
  /** Where the room is, e.g. "Ground floor". */
  location: string | null
  /** Null for students and parents. */
  students: number | null
  capacity: number
  /** Classes still to come from this slot, and the first of them. */
  upcoming: number
  next: { date: string; start: string; end: string } | null
}

const modeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const

const slotInclude = {
  room: { select: { name: true, type: true } },
  batch: {
    select: {
      code: true,
      course: { select: { name: true } },
      room: { select: { id: true, name: true, type: true } },
      trainers: {
        orderBy: { isMain: "desc" as const },
        select: { trainerId: true, trainer: { select: { name: true } } },
      },
    },
  },
}

type SlotRow = {
  id: string
  batchId: string
  weekday: keyof typeof toDay
  startTime: string
  endTime: string
  roomId: string | null
  room: { name: string; type: "PHYSICAL" | "ONLINE" } | null
  batch: {
    code: string
    course: { name: string }
    room: { id: string; name: string; type: "PHYSICAL" | "ONLINE" } | null
    trainers: { trainerId: string; trainer: { name: string } }[]
  }
}

function toView(s: SlotRow): SlotView {
  // A slot without its own room uses the batch's room.
  const room = s.room ?? s.batch.room
  const day = toDay[s.weekday]
  return {
    id: s.id,
    batchId: s.batchId,
    batch: s.batch.code,
    course: s.batch.course.name,
    day,
    start: s.startTime,
    end: s.endTime,
    roomId: s.roomId ?? s.batch.room?.id ?? null,
    room: room?.name ?? "No room",
    roomName: room?.name ?? "No room",
    roomOnline: room?.type === "ONLINE",
    trainerIds: s.batch.trainers.map((t) => t.trainerId),
    trainers: s.batch.trainers.map((t) => t.trainer.name),
    label: `${s.batch.code} · ${day} ${s.startTime}–${s.endTime}`,
  }
}

/** Current slots (batch not finished, slot not ended). */
const currentSlots = () => ({ validTo: null, batch: notFinished() })

async function readSlots(db: TenantDb | TenantTx, batchIds?: string[] | null) {
  const rows = await db.timetableSlot.findMany({
    where: { ...currentSlots(), batchId: inScope(batchIds ?? null) },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
    include: slotInclude,
  })
  return rows.map(toView)
}

/**
 * What a batch's weekly classes would clash with after it got a trainer or
 * another room. Call it inside the transaction, once the change is written;
 * clashes the change did not cause are left out.
 */
export async function batchClash(
  tx: TenantTx,
  batchId: string,
  change: { trainerId: string } | "room",
): Promise<string | null> {
  const slots = await readSlots(tx)
  const others = slots.filter((s) => s.batchId !== batchId)
  const details = slots
    .filter((s) => s.batchId === batchId)
    .flatMap((s) =>
      change === "room"
        ? findClashes(s, others).filter((c) => c.kind === "Room")
        : findClashes({ ...s, trainerIds: [change.trainerId] }, others).filter(
            (c) => c.kind === "Trainer",
          ),
    )
    .map((c) => c.detail)
  return details.length ? [...new Set(details)].join(". ") : null
}

export async function listSlots(
  ctx: Context,
): Promise<(SlotView & { details: SlotDetails })[]> {
  const scope = await ownBatchIds(ctx, "timetable")
  const seesCount = scope === null || ctx.viewer?.role === "trainer"
  const toCome = {
    status: "SCHEDULED" as const,
    startsAt: { gt: new Date() },
  }
  const room = { select: { location: true } }
  const [slots, rows] = await Promise.all([
    readSlots(ctx.db, scope),
    ctx.db.timetableSlot.findMany({
      where: { ...currentSlots(), batchId: inScope(scope) },
      select: {
        id: true,
        room,
        _count: { select: { sessions: { where: toCome } } },
        sessions: {
          where: toCome,
          orderBy: { startsAt: "asc" },
          take: 1,
          select: { startsAt: true, endsAt: true },
        },
        batch: {
          select: {
            mode: true,
            capacity: true,
            startDate: true,
            endDate: true,
            room,
            intake: { select: { name: true } },
            _count: {
              select: {
                enrolments: { where: { status: { not: "CANCELLED" } } },
              },
            },
          },
        },
      },
    }),
  ])
  const byId = new Map(rows.map((r) => [r.id, r]))
  return slots.flatMap((s) => {
    const r = byId.get(s.id)
    if (!r) return []
    const next = r.sessions[0]
    const details: SlotDetails = {
      mode: modeLabel[r.batch.mode],
      intake: r.batch.intake.name,
      from: isoDay(r.batch.startDate),
      to: isoDay(r.batch.endDate),
      location: (r.room ?? r.batch.room)?.location || null,
      students: seesCount ? r.batch._count.enrolments : null,
      capacity: r.batch.capacity,
      upcoming: r._count.sessions,
      next: next
        ? {
            date: campusClock(next.startsAt).date,
            start: campusClock(next.startsAt).time,
            end: campusClock(next.endsAt).time,
          }
        : null,
    }
    return [{ ...s, details }]
  })
}

export type TimetableChoices = {
  batches: {
    id: string
    code: string
    course: string
    roomId: string | null
    trainerIds: string[]
    online: boolean
  }[]
  rooms: { value: string; label: string; online: boolean }[]
  trainers: { value: string; label: string }[]
}

/** Batches, rooms and trainers for the timetable filters and Add class slot. */
export async function timetableChoices(
  ctx: Context,
): Promise<TimetableChoices> {
  const scope = await ownBatchIds(ctx, "timetable")
  const [batches, rooms, trainers] = await Promise.all([
    ctx.db.batch.findMany({
      where: { ...notFinished(), id: inScope(scope) },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        mode: true,
        roomId: true,
        course: { select: { name: true } },
        room: { select: { type: true } },
        trainers: { select: { trainerId: true } },
      },
    }),
    ctx.db.room.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true },
    }),
    ctx.db.trainer.findMany({
      where: scope ? { batches: { some: { batchId: { in: scope } } } } : {},
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ])
  return {
    batches: batches.map((b) => ({
      id: b.id,
      code: b.code,
      course: b.course.name,
      roomId: b.roomId,
      trainerIds: b.trainers.map((t) => t.trainerId),
      online: b.room?.type === "ONLINE" || b.mode === "BLENDED",
    })),
    rooms: rooms.map((r) => ({
      value: r.id,
      label: r.name,
      online: r.type === "ONLINE",
    })),
    trainers: trainers.map((t) => ({ value: t.id, label: t.name })),
  }
}

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:30")

export const slotSchema = z
  .object({
    batchId: z.string().min(1, "Choose a batch."),
    day: z.enum(weekdays),
    start: time,
    end: time,
    /** Empty = the batch's own room. */
    roomId: z.string(),
  })
  .refine((v) => timesInOrder(v.start, v.end), {
    message: "End time must be after the start time.",
    path: ["end"],
  })

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

const write = {
  module: "core" as const,
  permission: { module: "timetable" as const, level: "full" as const },
}

export function createSlotFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; sessions: number; label: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: slotSchema,
      audit: (_input, r) => ({
        action: "create",
        module: "timetable",
        recordType: "timetable_slot",
        recordId: r.id,
        summary: `Class slot added: ${r.label} (${r.sessions} classes)`,
      }),
    },
    async ({ tx }, input) => {
      const batch = await tx.batch.findFirst({
        where: { id: input.batchId, ...notFinished() },
        select: {
          id: true,
          code: true,
          startDate: true,
          endDate: true,
          roomId: true,
          room: { select: { name: true, type: true } },
          trainers: {
            orderBy: { isMain: "desc" },
            select: { trainerId: true },
          },
        },
      })
      if (!batch)
        throw fieldError("batchId", "Choose a batch that has not finished.")
      if (!batch.trainers.length)
        throw fieldError(
          "batchId",
          "This batch has no trainer. Assign a trainer to the batch first.",
        )
      const room = input.roomId
        ? await tx.room.findFirst({
            where: { id: input.roomId },
            select: { id: true, name: true, type: true },
          })
        : null
      if (input.roomId && !room) throw fieldError("roomId", "Choose a room.")
      const usedRoom =
        room ?? (batch.room && { id: batch.roomId!, ...batch.room })

      const label = `${batch.code} · ${input.day} ${input.start}–${input.end}`
      const clashes = findClashes(
        {
          batchId: batch.id,
          day: input.day,
          start: input.start,
          end: input.end,
          roomId: usedRoom?.id ?? null,
          roomName: usedRoom?.name ?? "No room",
          roomOnline: usedRoom?.type === "ONLINE",
          trainerIds: batch.trainers.map((t) => t.trainerId),
          label,
        },
        await readSlots(tx),
      )
      if (clashes.length)
        throw fieldError("start", clashes.map((c) => c.detail).join(". "))

      const today = campusToday()
      const from = [today, isoDay(batch.startDate)].sort().at(-1)!
      const holidays = await tx.holiday.findMany({
        where: { date: { gte: new Date(from), lte: batch.endDate } },
        select: { date: true },
      })
      const dates = sessionDates({
        from,
        until: isoDay(batch.endDate),
        day: input.day,
        holidays: new Set(holidays.map((h) => isoDay(h.date))),
      })

      const slot = await tx.timetableSlot.create({
        data: {
          tenantId: ctx.tenantId,
          batchId: batch.id,
          roomId: input.roomId || null,
          weekday: fromDay[input.day],
          startTime: input.start,
          endTime: input.end,
          validFrom: new Date(from),
        },
        select: { id: true },
      })
      await tx.classSession.createMany({
        data: dates.map((date) => ({
          tenantId: ctx.tenantId,
          batchId: batch.id,
          slotId: slot.id,
          roomId: usedRoom?.id ?? null,
          trainerId: batch.trainers[0]?.trainerId ?? null,
          startsAt: campusInstant(date, input.start),
          endsAt: campusInstant(date, input.end),
          topic: "",
        })),
      })
      return { id: slot.id, sessions: dates.length, label }
    },
    raw,
  )
}

export const deleteSlotSchema = z.object({ slotId: z.string().min(1) })

export function deleteSlotFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ removed: number; label: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteSlotSchema,
      audit: (input, r) => ({
        action: "delete",
        module: "timetable",
        recordType: "timetable_slot",
        recordId: input.slotId,
        summary: `Class slot removed: ${r.label} (${r.removed} upcoming classes)`,
      }),
    },
    async ({ tx }, input) => {
      const slot = await tx.timetableSlot.findFirst({
        where: { id: input.slotId },
        select: {
          id: true,
          weekday: true,
          startTime: true,
          endTime: true,
          batch: { select: { code: true } },
        },
      })
      if (!slot) throw new ActionError("This class slot no longer exists.")
      // Classes already held or cancelled stay; only upcoming ones go.
      const { count } = await tx.classSession.deleteMany({
        where: {
          slotId: slot.id,
          status: "SCHEDULED",
          startsAt: { gte: new Date() },
        },
      })
      await tx.timetableSlot.delete({ where: { id: slot.id } })
      return {
        removed: count,
        label: `${slot.batch.code} · ${toDay[slot.weekday]} ${slot.startTime}–${slot.endTime}`,
      }
    },
    raw,
  )
}
