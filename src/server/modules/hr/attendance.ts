import "server-only"
import { z } from "zod"
import {
  DEFAULT_OFFICE,
  NO_TIME_MARKS,
  hoursBetween,
  isLate,
  lateBy,
  monthEnd,
  monthStart,
  type OfficeHours,
  type StaffMark,
} from "@/lib/hr-rules"
import type { TenantSettings } from "@/lib/tenancy"
import {
  addDays,
  campusClock,
  campusInstant,
  campusToday,
  weekdayIndex,
} from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { isAdmin, requirePermission } from "@/server/guards/guards"
import { dateOf, isoDay, loadPeople } from "./people"
import { runSelfAction } from "./self"

// Staff attendance: one row per person per day. People check themselves in
// and out (source "web"); HR corrects a day with a note (source "manual").
// Trainers' taught hours come from their COMPLETED class sessions.

type Db = TenantDb | TenantTx

const markLabel: Record<string, StaffMark> = {
  PRESENT: "Present",
  LATE: "Late",
  HALF_DAY: "Half day",
  ABSENT: "Absent",
  ON_LEAVE: "On leave",
  HOLIDAY: "Holiday",
}
const markEnum = {
  Present: "PRESENT",
  Late: "LATE",
  "Half day": "HALF_DAY",
  Absent: "ABSENT",
  "On leave": "ON_LEAVE",
  Holiday: "HOLIDAY",
} as const

/** Approved leave covering `date`, per user. */
async function leaveOn(db: Db, date: string, userIds?: string[]) {
  const rows = await db.leaveRequest.findMany({
    where: {
      status: "APPROVED",
      fromDate: { lte: dateOf(date) },
      toDate: { gte: dateOf(date) },
      ...(userIds ? { userId: { in: userIds } } : {}),
    },
    select: { userId: true, type: true, toDate: true },
  })
  return new Map(rows.map((r) => [r.userId, r]))
}

/**
 * Hours of COMPLETED class sessions in a month, per trainer user id. Saving
 * attendance completes a class while it still runs, so only classes whose end
 * time has passed count.
 */
export async function hoursTaught(
  db: Db,
  month: string,
): Promise<Map<string, number>> {
  const from = campusInstant(monthStart(month), "00:00")
  const to = campusInstant(addDays(monthEnd(month), 1), "00:00")
  const sessions = await db.classSession.findMany({
    where: {
      status: "COMPLETED",
      startsAt: { gte: from, lt: to },
      endsAt: { lte: new Date() },
      trainer: { userId: { not: null } },
    },
    select: {
      startsAt: true,
      endsAt: true,
      trainer: { select: { userId: true } },
    },
  })
  const hours = new Map<string, number>()
  for (const s of sessions) {
    const id = s.trainer!.userId!
    const h = (s.endsAt.getTime() - s.startsAt.getTime()) / 3_600_000
    hours.set(id, (hours.get(id) ?? 0) + h)
  }
  for (const [id, h] of hours) hours.set(id, Math.round(h * 10) / 10)
  return hours
}

export type TodayStatus = StaffMark | "Not in yet"

export type TodayRow = {
  userId: string
  name: string
  designation: string
  href: string
  checkIn?: string
  checkOut?: string
  status: TodayStatus
  lateBy: number
  leaveNote?: string
  isSelf: boolean
}

/** The institute's office hours (Settings › Institute), or the default day. */
export async function officeHours(
  db: Db,
  tenantId: string,
): Promise<OfficeHours> {
  const tenant = await db.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { settings: true },
  })
  return (tenant.settings as TenantSettings).officeHours ?? DEFAULT_OFFICE
}

/** Today's row for each person who checks in (monthly pay). Needs "staff" view. */
export async function attendanceToday(ctx: Context): Promise<TodayRow[]> {
  await requirePermission(ctx, "staff", "view")
  const today = campusToday()
  const people = (await loadPeople(ctx.db)).filter(
    (p) => p.payBasis === "Monthly",
  )
  const [rows, leave, office] = await Promise.all([
    ctx.db.staffAttendance.findMany({ where: { date: dateOf(today) } }),
    leaveOn(ctx.db, today),
    officeHours(ctx.db, ctx.tenantId),
  ])
  const byUser = new Map(rows.map((r) => [r.userId, r]))
  return people.map((p) => {
    const a = byUser.get(p.id)
    const l = leave.get(p.id)
    const status: TodayStatus = a
      ? markLabel[a.status]!
      : l
        ? "On leave"
        : "Not in yet"
    return {
      userId: p.id,
      name: p.name,
      designation: p.designation,
      href: p.href,
      checkIn: a?.checkIn ?? undefined,
      checkOut: a?.checkOut ?? undefined,
      status,
      lateBy: a?.checkIn ? lateBy(a.checkIn, office) : 0,
      leaveNote: l
        ? `${l.type.charAt(0)}${l.type.slice(1).toLowerCase()} leave until ${isoDay(l.toDate)}`
        : undefined,
      isSelf: p.id === ctx.viewer?.membershipId,
    }
  })
}

export type MonthRow = {
  userId: string
  name: string
  href: string
  kind: "Staff" | "Trainer"
  payBasis: "Monthly" | "Hourly"
  rate?: number
  present: number
  late: number
  absent: number
  onLeave: number
  /** Hours between check-in and check-out. */
  hoursWorked: number
  /** Trainers only: COMPLETED class-session hours. */
  hoursTaught?: number
  days: Record<string, StaffMark>
  /** Saved check-in and check-out per day, for the correction form. */
  times: Record<string, { in?: string; out?: string }>
  isSelf: boolean
}

/** Each person's month: marks per day and totals. Needs "staff" view. */
export async function attendanceMonth(
  ctx: Context,
  month: string,
): Promise<MonthRow[]> {
  await requirePermission(ctx, "staff", "view")
  const rows = await monthRows(ctx.db, month)
  return rows.map((r) => ({
    ...r,
    isSelf: r.userId === ctx.viewer?.membershipId,
  }))
}

/**
 * The register of a month. Days nobody marked show a holiday or approved
 * leave where there is one. People who left are listed for their last month.
 */
export async function monthRows(db: Db, month: string): Promise<MonthRow[]> {
  const first = monthStart(month)
  const today = campusToday()
  const last = monthEnd(month) < today ? monthEnd(month) : today
  const [everyone, rows, taught, leave, holidayRows] = await Promise.all([
    loadPeople(db, { on: monthEnd(month), left: true }),
    db.staffAttendance.findMany({
      where: {
        date: { gte: dateOf(monthStart(month)), lte: dateOf(monthEnd(month)) },
      },
    }),
    hoursTaught(db, month),
    db.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: { lte: dateOf(monthEnd(month)) },
        toDate: { gte: dateOf(first) },
      },
      select: { userId: true, fromDate: true, toDate: true },
    }),
    db.holiday.findMany({
      where: { date: { gte: dateOf(first), lte: dateOf(monthEnd(month)) } },
      select: { date: true },
    }),
  ])
  const holidays = new Set(holidayRows.map((h) => isoDay(h.date)))
  const people = everyone.filter(
    (p) =>
      p.joined <= monthEnd(month) &&
      (p.status !== "Inactive" || (p.left && p.left >= first)),
  )
  return people.map((p) => {
    const mine = rows.filter((r) => r.userId === p.id)
    const days: Record<string, StaffMark> = Object.fromEntries(
      mine.map((r) => [isoDay(r.date), markLabel[r.status]!]),
    )
    const away = leave.filter((l) => l.userId === p.id)
    for (let d = first; d <= last; d = addDays(d, 1)) {
      if (days[d] || d < p.joined || (p.left && d > p.left)) continue
      if (holidays.has(d)) days[d] = "Holiday"
      else if (
        weekdayIndex(d) !== 6 &&
        away.some((l) => isoDay(l.fromDate) <= d && isoDay(l.toDate) >= d)
      )
        days[d] = "On leave"
    }
    const count = (s: string) => mine.filter((r) => r.status === s).length
    return {
      userId: p.id,
      name: p.name,
      href: p.href,
      kind: p.kind,
      payBasis: p.payBasis,
      rate: p.rate,
      present: count("PRESENT") + count("HALF_DAY"),
      late: count("LATE"),
      absent: count("ABSENT"),
      onLeave: Object.values(days).filter((m) => m === "On leave").length,
      hoursWorked: Math.round(
        mine.reduce(
          (n, r) =>
            n +
            (r.checkIn && r.checkOut ? hoursBetween(r.checkIn, r.checkOut) : 0),
          0,
        ),
      ),
      hoursTaught: p.kind === "Trainer" ? (taught.get(p.id) ?? 0) : undefined,
      days,
      times: Object.fromEntries(
        mine.map((r) => [
          isoDay(r.date),
          { in: r.checkIn ?? undefined, out: r.checkOut ?? undefined },
        ]),
      ),
      isSelf: false,
    }
  })
}

/** The viewer's own recent days, newest first. */
export async function myAttendance(ctx: Context, take = 31) {
  if (!ctx.viewer) return []
  return attendanceOf(ctx.db, ctx.viewer.membershipId, take)
}

/** One person's recent days, newest first (no permission check; callers check). */
export async function attendanceOf(db: Db, userId: string, take = 31) {
  const rows = await db.staffAttendance.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take,
  })
  return rows.map((r) => ({
    date: isoDay(r.date),
    checkIn: r.checkIn ?? undefined,
    checkOut: r.checkOut ?? undefined,
    status: markLabel[r.status]!,
  }))
}

async function selfRecord(ctx: Context, tx: TenantTx) {
  const [me] = await loadPeople(tx, { userId: ctx.viewer!.membershipId })
  if (!me) throw new ActionError("You are not on the HR records.")
  return me
}

/** Self service: check in now (campus clock). Late after the office start plus grace. */
export function checkInFor(
  ctx: Context,
  now: Date = new Date(),
): Promise<ActionResult<{ id: string; time: string; late: boolean }>> {
  return runSelfAction(
    ctx,
    {
      input: z.object({}),
      module: "hr",
      audit: (_i, r) => ({
        action: "create",
        module: "staff",
        recordType: "staff_attendance",
        recordId: r.id,
        summary: `Checked in at ${r.time}${r.late ? " (late)" : ""}`,
      }),
    },
    async ({ tx }) => {
      await selfRecord(ctx, tx)
      const { date, time } = campusClock(now)
      const userId = ctx.viewer!.membershipId
      const existing = await tx.staffAttendance.findFirst({
        where: { userId, date: dateOf(date) },
        select: { id: true },
      })
      if (existing) throw new ActionError("You have already checked in today.")
      const late = isLate(time, await officeHours(tx, ctx.tenantId))
      const row = await tx.staffAttendance.create({
        data: {
          tenantId: ctx.tenantId,
          userId,
          date: dateOf(date),
          checkIn: time,
          status: late ? "LATE" : "PRESENT",
          source: "web",
        },
        select: { id: true },
      })
      return { id: row.id, time, late }
    },
    {},
  )
}

/** Self service: check out now (campus clock). */
export function checkOutFor(
  ctx: Context,
  now: Date = new Date(),
): Promise<ActionResult<{ id: string; time: string }>> {
  return runSelfAction(
    ctx,
    {
      input: z.object({}),
      module: "hr",
      audit: (_i, r) => ({
        action: "update",
        module: "staff",
        recordType: "staff_attendance",
        recordId: r.id,
        summary: `Checked out at ${r.time}`,
      }),
    },
    async ({ tx }) => {
      await selfRecord(ctx, tx)
      const { date, time } = campusClock(now)
      const row = await tx.staffAttendance.findFirst({
        where: { userId: ctx.viewer!.membershipId, date: dateOf(date) },
      })
      if (!row?.checkIn) throw new ActionError("Check in first.")
      if (row.checkOut) throw new ActionError("You have already checked out.")
      if (time <= row.checkIn)
        throw new ActionError("Check-out must be after check-in.")
      await tx.staffAttendance.update({
        where: { id: row.id },
        data: { checkOut: time },
      })
      return { id: row.id, time }
    },
    {},
  )
}

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:05.")
  .optional()
  .or(z.literal("").transform(() => undefined))

export const correctionSchema = z.object({
  userId: z.string().min(1),
  date: z.iso.date("Enter a valid date."),
  status: z.enum([
    "Present",
    "Late",
    "Half day",
    "Absent",
    "On leave",
    "Holiday",
  ]),
  checkIn: time,
  checkOut: time,
  note: z
    .string()
    .trim()
    .min(5, "Say why the day is corrected (at least 5 characters).")
    .max(255),
})

/**
 * HR corrects one person's day, today or earlier. Needs "staff" full; the note
 * is required. Absent days cost pay, so only an admin corrects their own.
 */
export function correctAttendanceFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: correctionSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "staff",
        recordType: "staff_attendance",
        recordId: r.id,
        summary: `Attendance corrected for ${input.date}: ${input.status} — ${input.note}`,
      }),
    },
    async ({ tx }, input) => {
      // Away all day: no times. Late: the arrival time is what makes it late.
      const away = NO_TIME_MARKS.includes(input.status)
      const checkIn = away ? undefined : input.checkIn
      const checkOut = away ? undefined : input.checkOut
      if (input.status === "Late" && !checkIn)
        throw new ActionError("Enter the arrival time for a late day.", {
          checkIn: ["Enter the arrival time."],
        })
      if (checkOut && !checkIn)
        throw new ActionError("Enter the check-in time too.", {
          checkIn: ["Enter the check-in time."],
        })
      if (checkIn && checkOut && checkOut <= checkIn)
        throw new ActionError("Check-out must be after check-in.")
      if (input.date > campusToday())
        throw new ActionError("You can't correct a day in the future.")
      if (input.userId === ctx.viewer!.membershipId && !isAdmin(ctx))
        throw new ActionError(
          "You can't correct your own attendance. Ask an admin to do it.",
        )
      const [person] = await loadPeople(tx, {
        userId: input.userId,
        left: true,
      })
      if (!person || (person.status === "Inactive" && !person.left))
        throw new ActionError("This person is not on HR.")
      if (
        input.date < person.joined ||
        (person.left && input.date > person.left)
      )
        throw new ActionError("This person was not working here on that day.")
      const data = {
        checkIn: checkIn ?? null,
        checkOut: checkOut ?? null,
        status: markEnum[input.status],
        source: "manual",
        note: input.note,
        editedById: ctx.viewer!.membershipId,
      }
      const existing = await tx.staffAttendance.findFirst({
        where: { userId: input.userId, date: dateOf(input.date) },
        select: { id: true },
      })
      if (existing)
        return tx.staffAttendance.update({
          where: { id: existing.id },
          data,
          select: { id: true },
        })
      return tx.staffAttendance.create({
        data: {
          tenantId: ctx.tenantId,
          userId: input.userId,
          date: dateOf(input.date),
          ...data,
        },
        select: { id: true },
      })
    },
    raw,
  )
}

/** The viewer's own taught hours for each month (trainer portal). */
export async function myHoursTaught(
  ctx: Context,
  months: string[],
): Promise<{ month: string; hours: number }[]> {
  if (!ctx.viewer) return []
  return hoursTaughtOf(ctx.db, ctx.viewer.membershipId, months)
}

/** One trainer's taught hours for each month (no permission check). */
export function hoursTaughtOf(db: Db, userId: string, months: string[]) {
  return Promise.all(
    months.map(async (month) => ({
      month,
      hours: (await hoursTaught(db, month)).get(userId) ?? 0,
    })),
  )
}
