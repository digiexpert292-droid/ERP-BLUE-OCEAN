import "server-only"
import { z } from "zod"
import { campusInstant, campusToday, formatDate } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// Holidays: days the institute is closed. Adding one cancels that day's
// scheduled classes; new timetable slots skip it. Removing a holiday does not
// bring cancelled classes back (they may already have been told).
// Permission row: "timetable".

export type HolidayRow = {
  id: string
  date: string
  label: string
  name: string
  past: boolean
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

export async function listHolidays(ctx: Context): Promise<HolidayRow[]> {
  await requirePermission(ctx, "timetable", "view")
  const today = campusToday()
  const rows = await ctx.db.holiday.findMany({ orderBy: { date: "asc" } })
  return rows.map((h) => {
    const date = isoDay(h.date)
    return {
      id: h.id,
      date,
      label: formatDate(date, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      name: h.name,
      past: date < today,
    }
  })
}

export const holidaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date."),
  name: z.string().trim().min(3, "Enter the holiday's name.").max(120),
})

const write = {
  module: "core" as const,
  permission: { module: "timetable" as const, level: "full" as const },
}

export function addHolidayFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; cancelled: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: holidaySchema,
      audit: (input, r) => ({
        action: "create",
        module: "timetable",
        recordType: "holiday",
        recordId: r.id,
        summary: `Holiday added: ${input.name} (${input.date}), ${r.cancelled} classes cancelled`,
      }),
    },
    async ({ tx }, input) => {
      const taken = await tx.holiday.findFirst({
        where: { date: new Date(input.date) },
        select: { id: true },
      })
      if (taken)
        throw new ActionError("This date is already a holiday.", {
          date: ["This date is already a holiday."],
        })
      const holiday = await tx.holiday.create({
        data: {
          tenantId: ctx.tenantId,
          date: new Date(input.date),
          name: input.name,
        },
        select: { id: true },
      })
      // The campus day runs 00:00–24:00 PKT.
      const { count } = await tx.classSession.updateMany({
        where: {
          status: "SCHEDULED",
          startsAt: {
            gte: campusInstant(input.date, "00:00"),
            lt: campusInstant(input.date, "24:00"),
          },
        },
        data: { status: "CANCELLED", cancelReason: `Holiday: ${input.name}` },
      })
      return { id: holiday.id, cancelled: count }
    },
    raw,
  )
}

const editHolidaySchema = holidaySchema.extend({ id: z.string().min(1) })

/**
 * Renames a holiday or moves it to another day. Classes on a new day are
 * cancelled; classes cancelled for the old day stay cancelled, as on delete.
 */
export function updateHolidayFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; cancelled: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: editHolidaySchema,
      audit: (input, r) => ({
        action: "update",
        module: "timetable",
        recordType: "holiday",
        recordId: input.id,
        summary: `Holiday edited: ${input.name} (${input.date})${r.cancelled ? `, ${r.cancelled} classes cancelled` : ""}`,
      }),
    },
    async ({ tx }, input) => {
      const holiday = await tx.holiday.findFirst({
        where: { id: input.id },
        select: { id: true, date: true },
      })
      if (!holiday) throw new ActionError("This holiday no longer exists.")
      const moved = isoDay(holiday.date) !== input.date
      if (moved) {
        const taken = await tx.holiday.findFirst({
          where: { date: new Date(input.date), id: { not: holiday.id } },
          select: { id: true },
        })
        if (taken)
          throw new ActionError("This date is already a holiday.", {
            date: ["This date is already a holiday."],
          })
      }
      await tx.holiday.update({
        where: { id: holiday.id },
        data: { date: new Date(input.date), name: input.name },
      })
      if (!moved) return { id: holiday.id, cancelled: 0 }
      const { count } = await tx.classSession.updateMany({
        where: {
          status: "SCHEDULED",
          startsAt: {
            gte: campusInstant(input.date, "00:00"),
            lt: campusInstant(input.date, "24:00"),
          },
        },
        data: { status: "CANCELLED", cancelReason: `Holiday: ${input.name}` },
      })
      return { id: holiday.id, cancelled: count }
    },
    raw,
  )
}

export const deleteHolidaySchema = z.object({ id: z.string().min(1) })

export function deleteHolidayFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteHolidaySchema,
      audit: (input, r) => ({
        action: "delete",
        module: "timetable",
        recordType: "holiday",
        recordId: input.id,
        summary: `Holiday removed: ${r.name}`,
      }),
    },
    async ({ tx }, input) => {
      const holiday = await tx.holiday.findFirst({
        where: { id: input.id },
        select: { id: true, name: true },
      })
      if (!holiday) throw new ActionError("This holiday no longer exists.")
      await tx.holiday.delete({ where: { id: holiday.id } })
      return holiday
    },
    raw,
  )
}
