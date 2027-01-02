import "server-only"
import { z } from "zod"
import {
  countWorkingDays,
  monthEnd,
  monthStart,
  policyFrom,
  type Employee,
  type LeaveStatus,
  type LeaveType,
  type PaidLeaveType,
} from "@/lib/hr-rules"
import { addDays, campusToday, weekdayIndex } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo } from "@/server/guards/guards"
import { deliverAfterCommit, notifyUsers } from "@/server/modules/comms/deliver"
import {
  contractsOn,
  dateOf,
  hrDesk,
  isoDay,
  loadPeople,
  ownHrLinks,
} from "./people"
import { runSelfAction } from "./self"

// Leave for the calendar year (Call 4). People apply for and cancel their
// own leave; HR ("staff" full) decides, enters leave for someone else (e.g. a
// guard without a login), and ends or cancels approved leave. Days skip
// Sundays and holidays.

type Db = TenantDb | TenantTx

const typeLabel: Record<string, LeaveType> = {
  ANNUAL: "Annual",
  CASUAL: "Casual",
  SICK: "Sick",
  UNPAID: "Unpaid",
}
const typeEnum = {
  Annual: "ANNUAL",
  Casual: "CASUAL",
  Sick: "SICK",
  Unpaid: "UNPAID",
} as const
const statusLabel: Record<string, LeaveStatus> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
}

export type LeaveBalance = {
  type: PaidLeaveType
  entitled: number
  taken: number
  pending: number
  left: number
}

/** Holiday dates between two days (inclusive). */
export async function holidayDates(db: Db, from: string, to: string) {
  const rows = await db.holiday.findMany({
    where: { date: { gte: dateOf(from), lte: dateOf(to) } },
    select: { date: true },
  })
  return rows.map((h) => isoDay(h.date))
}

async function balancesFor(
  db: Db,
  userId: string,
  year: string,
): Promise<LeaveBalance[]> {
  const [{ current, next }, rows] = await Promise.all([
    contractsOn(db, campusToday(), [userId]),
    db.leaveRequest.findMany({
      where: {
        userId,
        status: { in: ["PENDING", "APPROVED"] },
        fromDate: {
          gte: dateOf(`${year}-01-01`),
          lte: dateOf(`${year}-12-31`),
        },
      },
      select: { type: true, status: true, days: true },
    }),
  ])
  const policy = policyFrom(
    (current.get(userId) ?? next.get(userId))?.leavePolicy,
  )
  return (Object.keys(policy) as PaidLeaveType[]).map((type) => {
    const sum = (status: string) =>
      rows
        .filter((r) => typeLabel[r.type] === type && r.status === status)
        .reduce((n, r) => n + Number(r.days), 0)
    const taken = sum("APPROVED")
    const pending = sum("PENDING")
    return {
      type,
      entitled: policy[type],
      taken,
      pending,
      left: policy[type] - taken,
    }
  })
}

const isDesk = (ctx: Context) => canDo(ctx, "staff", "view")

/**
 * Days left per type this calendar year. Desk users ("staff" view) may ask
 * for anyone; everyone else gets their own.
 */
export async function leaveBalances(
  ctx: Context,
  userId?: string,
): Promise<LeaveBalance[]> {
  if (!ctx.viewer) throw new AccessError("SIGN_IN")
  const own = ctx.viewer.membershipId
  const target = userId && (await isDesk(ctx)) ? userId : own
  return balancesFor(ctx.db, target, campusToday().slice(0, 4))
}

export type LeaveRow = {
  id: string
  userId: string
  name: string
  designation: string
  isTrainer: boolean
  type: LeaveType
  from: string
  to: string
  days: number
  reason: string
  cover?: string
  requested: string
  status: LeaveStatus
  decidedBy?: string
  note?: string
  /** Days left per paid type now. */
  balance: Record<string, number>
  isOwn: boolean
}

/** The desk ("staff" view) sees every request; others see their own. */
export async function leaveRows(ctx: Context): Promise<LeaveRow[]> {
  if (!ctx.viewer) throw new AccessError("SIGN_IN")
  const me = ctx.viewer.membershipId
  const desk = await isDesk(ctx)
  const rows = await ctx.db.leaveRequest.findMany({
    where: desk ? {} : { userId: me },
    orderBy: { createdAt: "desc" },
    include: {
      cover: { select: { name: true } },
      decidedBy: { select: { name: true } },
    },
  })
  const people = await loadPeople(ctx.db, { left: true })
  const year = campusToday().slice(0, 4)
  const balances = new Map<string, Record<string, number>>()
  for (const id of new Set(rows.map((r) => r.userId)))
    balances.set(
      id,
      Object.fromEntries(
        (await balancesFor(ctx.db, id, year)).map((b) => [b.type, b.left]),
      ),
    )
  return rows.map((r) => {
    const p = people.find((x) => x.id === r.userId)
    return {
      id: r.id,
      userId: r.userId,
      name: p?.name ?? "Former staff",
      designation: p?.designation ?? "",
      isTrainer: p?.kind === "Trainer",
      type: typeLabel[r.type]!,
      from: isoDay(r.fromDate),
      to: isoDay(r.toDate),
      days: Number(r.days),
      reason: r.reason,
      cover: r.cover?.name,
      requested: isoDay(r.createdAt),
      status: statusLabel[r.status]!,
      decidedBy: r.decidedBy?.name,
      note: r.decisionNote ?? undefined,
      balance: balances.get(r.userId) ?? {},
      isOwn: r.userId === me,
    }
  })
}

/** Trainers who can cover classes (for the request form). */
export async function coverChoices(ctx: Context) {
  if (!ctx.viewer) return []
  const people = await loadPeople(ctx.db)
  return people
    .filter((p) => p.kind === "Trainer" && p.id !== ctx.viewer!.membershipId)
    .map((p) => ({ id: p.id, name: p.name }))
}

export const applySchema = z
  .object({
    type: z.enum(["Annual", "Casual", "Sick", "Unpaid"]),
    from: z.iso.date("Enter a valid date."),
    to: z.iso.date("Enter a valid date."),
    reason: z.string().trim().min(3, "Give a short reason.").max(255),
    /** Empty means no cover. */
    coverUserId: z
      .string()
      .optional()
      .transform((v) => v || undefined),
  })
  .refine((v) => v.to >= v.from, {
    message: "The end date must be on or after the start date.",
    path: ["to"],
  })

/** Checks dates, overlap, balance and cover, then saves the request. */
async function createLeave(
  tx: TenantTx,
  ctx: Context,
  userId: string,
  input: z.infer<typeof applySchema>,
  /** Set when HR enters it: saved as approved. */
  decidedById?: string,
) {
  const own = !decidedById
  const [person] = await loadPeople(tx, { userId })
  if (!person)
    throw new ActionError(
      own ? "You are not on the HR records." : "This person is not on HR.",
    )
  if (input.from.slice(0, 4) !== input.to.slice(0, 4))
    throw new ActionError(
      "Leave can't cross into the next year. Send two requests.",
    )
  const days = countWorkingDays(
    input.from,
    input.to,
    await holidayDates(tx, input.from, input.to),
  )
  if (days <= 0) throw new ActionError("These dates have no working days.")
  const overlap = await tx.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ["PENDING", "APPROVED"] },
      fromDate: { lte: dateOf(input.to) },
      toDate: { gte: dateOf(input.from) },
    },
    select: { id: true },
  })
  if (overlap)
    throw new ActionError(
      `${own ? "You already have" : "They already have"} leave on some of these days.`,
    )
  if (input.type !== "Unpaid") {
    const b = (await balancesFor(tx, userId, input.from.slice(0, 4))).find(
      (x) => x.type === input.type,
    )!
    const left = b.left - b.pending
    if (days > left)
      throw new ActionError(
        `Only ${Math.max(0, left)} ${input.type.toLowerCase()} days left. Choose Unpaid for the rest.`,
      )
  }
  if (input.coverUserId) {
    const cover = await loadPeople(tx, { userId: input.coverUserId })
    if (!cover.length || input.coverUserId === userId)
      throw new ActionError("Choose someone else to cover the classes.")
  }
  const row = await tx.leaveRequest.create({
    data: {
      tenantId: ctx.tenantId,
      userId,
      type: typeEnum[input.type],
      fromDate: dateOf(input.from),
      toDate: dateOf(input.to),
      days,
      reason: input.reason,
      coverUserId: input.coverUserId ?? null,
      ...(decidedById
        ? { status: "APPROVED" as const, decidedById, decidedAt: new Date() }
        : {}),
    },
    select: { id: true },
  })
  return { id: row.id, days, name: person.name }
}

/** Self service: apply for leave. HR gets a notice in the portal. */
export async function applyLeaveFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; days: number }>> {
  return runSelfAction(
    ctx,
    {
      input: applySchema,
      module: "hr",
      audit: (input, r) => ({
        action: "create",
        module: "staff",
        recordType: "leave_request",
        recordId: r.id,
        summary: `${input.type} leave requested: ${input.from} to ${input.to} (${r.days} days)`,
      }),
    },
    async ({ tx }, input) => {
      const userId = ctx.viewer!.membershipId
      const r = await createLeave(tx, ctx, userId, input)
      await notifyUsers(tx, {
        userIds: (await hrDesk(tx)).filter((id) => id !== userId),
        type: "Leave",
        title: `${r.name} asked for ${input.type.toLowerCase()} leave`,
        detail: `${input.from} to ${input.to} (${r.days} day${r.days === 1 ? "" : "s"}) — ${input.reason}`,
        link: "/admin/hr/leave",
        channels: ["Portal"],
        source: "Leave",
        sourceId: r.id,
      })
      return { id: r.id, days: r.days }
    },
    raw,
  )
}

const hrWrite = {
  module: "hr" as const,
  permission: { module: "staff" as const, level: "full" as const },
}

export const recordSchema = z.intersection(
  applySchema,
  z.object({ userId: z.string().min(1, "Choose a person.") }),
)

/**
 * HR enters leave for someone else, already approved: a phone call from
 * someone sick, or staff without a login. Never for themselves.
 */
export async function recordLeaveFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; days: number }>> {
  const r = await runAction(
    ctx,
    {
      ...hrWrite,
      input: recordSchema,
      audit: (input, r: { id: string; days: number; outbox: string[] }) => ({
        action: "create",
        module: "staff",
        recordType: "leave_request",
        recordId: r.id,
        summary: `${input.type} leave entered by HR: ${input.from} to ${input.to} (${r.days} days)`,
      }),
    },
    async ({ tx }, input) => {
      const me = ctx.viewer!.membershipId
      if (input.userId === me)
        throw new ActionError(
          "Use Request leave for your own leave; someone else decides it.",
        )
      const row = await createLeave(tx, ctx, input.userId, input, me)
      const outbox = await notifyUsers(tx, {
        userIds: [input.userId],
        type: "Leave",
        title: `HR entered ${input.type.toLowerCase()} leave for you`,
        detail: `${input.from} to ${input.to} — ${input.reason}`,
        link: (await ownHrLinks(tx, [input.userId]))(input.userId),
        channels: ["Portal", "Email"],
        source: "Leave",
        sourceId: row.id,
      })
      outbox.push(
        ...(await tellCover(tx, {
          id: row.id,
          coverUserId: input.coverUserId ?? null,
          from: input.from,
          to: input.to,
          name: row.name,
        })),
      )
      return { id: row.id, days: row.days, outbox }
    },
    raw,
  )
  if (!r.ok) return r
  await deliverAfterCommit(ctx.tenantId, r.data.outbox)
  return { ok: true, data: { id: r.data.id, days: r.data.days } }
}

/** Tells the person covering the classes that they do. */
async function tellCover(
  tx: TenantTx,
  leave: {
    id: string
    coverUserId: string | null
    from: string
    to: string
    name: string
  },
): Promise<string[]> {
  if (!leave.coverUserId) return []
  return notifyUsers(tx, {
    userIds: [leave.coverUserId],
    type: "Class",
    title: `You cover ${leave.name}'s classes`,
    detail: `${leave.from} to ${leave.to}. The classes are on your Today page and timetable.`,
    link: "/trainer/timetable",
    channels: ["Portal", "Email"],
    source: "Leave",
    sourceId: leave.id,
  })
}

export const endSchema = z.object({
  id: z.string().min(1),
  /** The last day they are really away; empty cancels the whole leave. */
  lastDay: z.iso.date("Enter a valid date.").or(z.literal("")),
  note: z.string().trim().min(5, "Say why (at least 5 characters).").max(255),
})

/**
 * HR cancels approved leave, or ends it early when someone is back sooner,
 * also once it has started. The unused days go back to the balance.
 */
export async function endLeaveFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const r = await runAction(
    ctx,
    {
      ...hrWrite,
      input: endSchema,
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "leave_request",
        recordId: input.id,
        summary: `Approved leave ${input.lastDay ? `ended early on ${input.lastDay}` : "cancelled"}: ${input.note}`,
      }),
    },
    async ({ tx }, input) => {
      const leave = await tx.leaveRequest.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          userId: true,
          status: true,
          fromDate: true,
          toDate: true,
          coverUserId: true,
          user: { select: { name: true } },
        },
      })
      if (!leave) throw new ActionError("This request no longer exists.")
      if (leave.userId === ctx.viewer!.membershipId)
        throw new ActionError(
          "You can't change your own leave. Ask an admin or someone else in HR.",
        )
      if (leave.status !== "APPROVED")
        throw new ActionError("Only approved leave can be changed here.")
      const from = isoDay(leave.fromDate)
      const to = isoDay(leave.toDate)
      if (input.lastDay && (input.lastDay < from || input.lastDay >= to))
        throw new ActionError(
          "The last day must be inside the leave and before its end.",
          { lastDay: [`Choose a day from ${from}, before ${to}.`] },
        )
      const days = input.lastDay
        ? countWorkingDays(
            from,
            input.lastDay,
            await holidayDates(tx, from, input.lastDay),
          )
        : 0
      if (input.lastDay && !days)
        throw new ActionError(
          "No working days would be left. Cancel the whole leave instead.",
        )
      await tx.leaveRequest.update({
        where: { id: leave.id },
        data: {
          ...(input.lastDay
            ? { toDate: dateOf(input.lastDay), days }
            : { status: "CANCELLED" as const }),
          decidedById: ctx.viewer!.membershipId,
          decidedAt: new Date(),
          decisionNote: input.note,
        },
      })
      const outbox = await notifyUsers(tx, {
        userIds: [leave.userId],
        type: "Leave",
        title: input.lastDay
          ? `Your leave now ends on ${input.lastDay}`
          : "Your leave was cancelled by HR",
        detail: `${from} to ${to} — ${input.note}`,
        link: (await ownHrLinks(tx, [leave.userId]))(leave.userId),
        channels: ["Portal", "Email"],
        source: "Leave",
        sourceId: leave.id,
      })
      if (leave.coverUserId)
        outbox.push(
          ...(await notifyUsers(tx, {
            userIds: [leave.coverUserId],
            type: "Class",
            title: `You no longer cover all of ${leave.user.name}'s classes`,
            detail: input.lastDay
              ? `Their leave now ends on ${input.lastDay}.`
              : `Their leave from ${from} to ${to} was cancelled.`,
            link: "/trainer/timetable",
            channels: ["Portal", "Email"],
            source: "Leave",
            sourceId: leave.id,
          })),
        )
      return { id: leave.id, outbox }
    },
    raw,
  )
  if (!r.ok) return r
  await deliverAfterCommit(ctx.tenantId, r.data.outbox)
  return { ok: true, data: { id: r.data.id } }
}

export const decideSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(255).optional(),
})

/**
 * HR approves or rejects a pending request, never their own; the requester is
 * told by portal and email.
 */
export async function decideLeaveFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const r = await runAction(
    ctx,
    {
      input: decideSchema,
      module: "hr",
      permission: { module: "staff", level: "full" },
      audit: (input) => ({
        action: "approve",
        module: "staff",
        recordType: "leave_request",
        recordId: input.id,
        summary: `Leave ${input.status === "APPROVED" ? "approved" : "rejected"}${input.note ? `: ${input.note}` : ""}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.status === "REJECTED" && (input.note ?? "").length < 5)
        throw new ActionError("Add a note saying why (at least 5 characters).")
      const leave = await tx.leaveRequest.findFirst({
        where: { id: input.id },
        select: {
          id: true,
          userId: true,
          status: true,
          type: true,
          fromDate: true,
          toDate: true,
          coverUserId: true,
          user: { select: { name: true } },
        },
      })
      if (!leave) throw new ActionError("This request no longer exists.")
      if (leave.userId === ctx.viewer!.membershipId)
        throw new ActionError(
          "You can't decide your own leave. Ask an admin or someone else in HR.",
        )
      const done = await tx.leaveRequest.updateMany({
        where: { id: leave.id, status: "PENDING" },
        data: {
          status: input.status,
          decidedById: ctx.viewer!.membershipId,
          decidedAt: new Date(),
          decisionNote: input.note || null,
        },
      })
      if (!done.count) throw new ActionError("This request is already decided.")
      const word = input.status === "APPROVED" ? "approved" : "rejected"
      const dates = `${isoDay(leave.fromDate)} to ${isoDay(leave.toDate)}`
      const outbox = await notifyUsers(tx, {
        userIds: [leave.userId],
        type: "Leave",
        title: `Your ${typeLabel[leave.type]!.toLowerCase()} leave was ${word}`,
        detail: `${dates}${input.note ? ` — ${input.note}` : ""}`,
        link: (await ownHrLinks(tx, [leave.userId]))(leave.userId),
        channels: ["Portal", "Email"],
        source: "Leave",
        sourceId: leave.id,
      })
      if (input.status === "APPROVED")
        outbox.push(
          ...(await tellCover(tx, {
            id: leave.id,
            coverUserId: leave.coverUserId,
            from: isoDay(leave.fromDate),
            to: isoDay(leave.toDate),
            name: leave.user.name,
          })),
        )
      return { id: leave.id, outbox }
    },
    raw,
  )
  if (!r.ok) return r
  await deliverAfterCommit(ctx.tenantId, r.data.outbox)
  return { ok: true, data: { id: r.data.id } }
}

/** The requester cancels while pending, or approved leave not yet started. */
export function cancelLeaveFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runSelfAction(
    ctx,
    {
      input: z.object({ id: z.string().min(1) }),
      module: "hr",
      audit: (input) => ({
        action: "update",
        module: "staff",
        recordType: "leave_request",
        recordId: input.id,
        summary: "Leave request cancelled",
      }),
    },
    async ({ tx }, input) => {
      const leave = await tx.leaveRequest.findFirst({
        where: { id: input.id, userId: ctx.viewer!.membershipId },
        select: { id: true, status: true, fromDate: true },
      })
      if (!leave) throw new ActionError("This request no longer exists.")
      const today = campusToday()
      const ok =
        leave.status === "PENDING" ||
        (leave.status === "APPROVED" && isoDay(leave.fromDate) > today)
      if (!ok) throw new ActionError("This leave can no longer be cancelled.")
      await tx.leaveRequest.update({
        where: { id: leave.id },
        data: { status: "CANCELLED" },
      })
      return { id: leave.id }
    },
    raw,
  )
}

/** The day until which a person's pay counts: their last day, else the contract's end. */
export const paidUntil = (p: Pick<Employee, "left" | "contractEnd">) =>
  p.left ?? p.contractEnd

/**
 * Working days of a month that are not paid, per user: approved unpaid leave,
 * and days marked absent (a half day counts 0.5). Leave that runs into the
 * next month is split; an absent mark on approved leave is not counted again.
 */
export async function daysOffIn(db: Db, month: string, people: Employee[]) {
  const first = monthStart(month)
  const last = monthEnd(month)
  const [leave, marks, holidays] = await Promise.all([
    db.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: { lte: dateOf(last) },
        toDate: { gte: dateOf(first) },
      },
      select: { userId: true, type: true, fromDate: true, toDate: true },
    }),
    db.staffAttendance.findMany({
      where: {
        date: { gte: dateOf(first), lte: dateOf(last) },
        status: { in: ["ABSENT", "HALF_DAY"] },
      },
      select: { userId: true, date: true, status: true },
    }),
    holidayDates(db, first, last),
  ])
  const off = new Set(holidays)
  const result = new Map<string, { unpaid: number; absent: number }>()
  for (const p of people) {
    const from = p.joined > first ? p.joined : first
    const end = paidUntil(p)
    const to = end && end < last ? end : last
    const works = (d: string) =>
      d >= from && d <= to && weekdayIndex(d) !== 6 && !off.has(d)
    const unpaid = new Set<string>()
    const onLeave = new Set<string>()
    for (const l of leave) {
      if (l.userId !== p.id) continue
      const end = isoDay(l.toDate)
      for (let d = isoDay(l.fromDate); d <= end; d = addDays(d, 1)) {
        if (!works(d)) continue
        onLeave.add(d)
        if (l.type === "UNPAID") unpaid.add(d)
      }
    }
    let absent = 0
    for (const m of marks) {
      const d = isoDay(m.date)
      if (m.userId === p.id && works(d) && !onLeave.has(d))
        absent += m.status === "ABSENT" ? 1 : 0.5
    }
    result.set(p.id, { unpaid: unpaid.size, absent })
  }
  return result
}

/** Holiday dates this year and next, so the request form can count days. */
export async function leaveHolidays(ctx: Context): Promise<string[]> {
  if (!ctx.viewer) return []
  const year = Number(campusToday().slice(0, 4))
  return holidayDates(ctx.db, `${year}-01-01`, `${year + 1}-12-31`)
}
