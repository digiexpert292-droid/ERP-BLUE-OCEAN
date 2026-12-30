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
import { campusInstant, campusToday } from "@/lib/time"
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

export async function listSlots(ctx: Context): Promise<SlotView[]> {
  return readSlots(ctx.db, await ownBatchIds(ctx, "timetable"))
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
      if (clashes.length) throw fieldError("start", clashes[0]!.detail)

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
