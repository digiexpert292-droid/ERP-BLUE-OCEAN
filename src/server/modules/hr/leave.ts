import "server-only"
import { z } from "zod"
import {
  countWorkingDays,
  monthEnd,
  monthStart,
  policyFrom,
  type LeaveStatus,
  type LeaveType,
  type PaidLeaveType,
} from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo } from "@/server/guards/guards"
import { deliverAfterCommit, notifyUsers } from "@/server/modules/comms/deliver"
import { contractsOn, dateOf, isoDay, loadPeople, ownHrLinks } from "./people"
import { runSelfAction } from "./self"

// Leave for the calendar year (Call 4). People apply for and cancel their
// own leave; HR ("staff" full) decides. Days skip Sundays and holidays.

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

/** Self service: apply for leave. */
export function applyLeaveFor(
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
      const [me] = await loadPeople(tx, { userId })
      if (!me) throw new ActionError("You are not on the HR records.")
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
        throw new ActionError("You already have leave on some of these days.")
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
          throw new ActionError("Choose someone else to cover your classes.")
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
        },
        select: { id: true },
      })
      return { id: row.id, days }
    },
    raw,
  )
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

/**
 * Approved unpaid leave days that fall in a month, per user. Leave that runs
 * into the next month is split: each month's payroll takes its own days.
 */
export async function unpaidDaysIn(db: Db, month: string) {
  const first = monthStart(month)
  const last = monthEnd(month)
  const [rows, holidays] = await Promise.all([
    db.leaveRequest.findMany({
      where: {
        type: "UNPAID",
        status: "APPROVED",
        fromDate: { lte: dateOf(last) },
        toDate: { gte: dateOf(first) },
      },
      select: { userId: true, fromDate: true, toDate: true },
    }),
    holidayDates(db, first, last),
  ])
  const days = new Map<string, number>()
  for (const r of rows) {
    const from = isoDay(r.fromDate)
    const to = isoDay(r.toDate)
    const n = countWorkingDays(
      from < first ? first : from,
      to > last ? last : to,
      holidays,
    )
    days.set(r.userId, (days.get(r.userId) ?? 0) + n)
  }
  return days
}

/** Holiday dates this year and next, so the request form can count days. */
export async function leaveHolidays(ctx: Context): Promise<string[]> {
  if (!ctx.viewer) return []
  const year = Number(campusToday().slice(0, 4))
  return holidayDates(ctx.db, `${year}-01-01`, `${year + 1}-12-31`)
}
