import "server-only"
import { z } from "zod"
import { toPkr, type PaymentMethod } from "@/lib/finance-rules"
import { dayClose } from "@/lib/fees-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"

// Cashier day close: at the end of a day each cashier sees the receipts they
// took, by method, counts the cash and closes the day. A difference between
// counted and recorded cash needs a note. One close per cashier per day.
// Totals are in PKR (other currencies at the fixed rates).
// Permission row: "fees" (full — the people who take payments).

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const methodLabel: Record<string, PaymentMethod> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
}

export type DayTotals = {
  byMethod: Record<string, number>
  total: number
  expectedCash: number
  receipts: number
}

export type DaySummary = {
  date: string
  payments: {
    id: string
    receipt: string
    student: string
    method: PaymentMethod
    amount: number
    currency: Currency
  }[]
  totals: DayTotals
  closed: {
    countedCash: number
    variance: number
    note: string | null
    closedAt: string
  } | null
}

/** The cashier's payments received that day (voided receipts left out). */
async function paymentsOf(
  db: TenantDb | TenantTx,
  cashierId: string,
  date: string,
) {
  const rows = await db.payment.findMany({
    where: {
      recordedById: cashierId,
      paidOn: new Date(date),
      receipt: { voidedAt: null },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      amount: true,
      currency: true,
      method: true,
      receipt: { select: { number: true } },
      invoice: { select: { student: { select: { name: true } } } },
    },
  })
  return rows.map((p) => ({
    id: p.id,
    receipt: p.receipt?.number ?? "—",
    student: p.invoice.student.name,
    method: methodLabel[p.method] ?? "Cash",
    amount: num(p.amount),
    currency: p.currency,
  }))
}

const totalsOf = (
  payments: DaySummary["payments"],
  countedCash = 0,
): DayTotals => {
  const r = dayClose(
    payments.map((p) => ({
      method: p.method,
      amount: toPkr(p.amount, p.currency),
    })),
    countedCash,
  )
  return {
    byMethod: r.byMethod,
    total: r.total,
    expectedCash: r.expectedCash,
    receipts: payments.length,
  }
}

const dateSchema = z.iso.date("Choose a date.")

export async function dayCloseSummary(
  ctx: Context,
  date: string,
): Promise<DaySummary> {
  await requirePermission(ctx, "fees", "full")
  const day = dateSchema.parse(date)
  const me = ctx.viewer!.membershipId
  const [payments, closed] = await Promise.all([
    paymentsOf(ctx.db, me, day),
    ctx.db.dayClose.findFirst({
      where: { cashierId: me, date: new Date(day) },
    }),
  ])
  return {
    date: day,
    payments,
    totals: totalsOf(payments),
    closed: closed
      ? {
          countedCash: num(closed.countedCash),
          variance: num(closed.variance),
          note: closed.note,
          closedAt: closed.closedAt.toISOString(),
        }
      : null,
  }
}

export const closeDaySchema = z.object({
  date: dateSchema,
  countedCash: z.coerce
    .number()
    .int("Use a whole amount.")
    .min(0)
    .max(999_999_999),
  note: z.string().trim().max(300).default(""),
})

export function closeDayFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; total: number; variance: number }>> {
  return runAction(
    ctx,
    {
      input: closeDaySchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType: "day_close",
        recordId: r.id,
        summary: `Day closed for ${input.date}: ${r.total} collected, cash difference ${r.variance}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.date > campusToday())
        throw new ActionError("A day in the future cannot be closed.", {
          date: ["A day in the future cannot be closed."],
        })
      const me = ctx.viewer!.membershipId
      const already = await tx.dayClose.findFirst({
        where: { cashierId: me, date: new Date(input.date) },
        select: { id: true },
      })
      if (already) throw new ActionError("You have already closed this day.")
      const totals = totalsOf(await paymentsOf(tx, me, input.date))
      const variance = input.countedCash - totals.expectedCash
      if (variance !== 0 && !input.note)
        throw new ActionError("Explain the cash difference before closing.", {
          note: ["Explain the difference before closing."],
        })
      const row = await tx.dayClose.create({
        data: {
          tenantId: ctx.tenantId,
          cashierId: me,
          date: new Date(input.date),
          totals,
          countedCash: input.countedCash,
          variance,
          note: input.note || null,
        },
        select: { id: true },
      })
      return { id: row.id, total: totals.total, variance }
    },
    raw,
  )
}

export type DayCloseRow = {
  id: string
  date: string
  cashier: string
  total: number
  expectedCash: number
  countedCash: number
  variance: number
  note: string | null
  receipts: number
}

/** Every closed day, newest first, for whoever checks the cashiers. */
export async function listDayCloses(ctx: Context): Promise<DayCloseRow[]> {
  await requirePermission(ctx, "fees", "full")
  const rows = await ctx.db.dayClose.findMany({
    orderBy: [{ date: "desc" }, { closedAt: "desc" }],
    take: 200,
  })
  const users = await ctx.db.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.cashierId))] } },
    select: { id: true, name: true },
  })
  const name = new Map(users.map((u) => [u.id, u.name]))
  return rows.map((r) => {
    const totals = r.totals as DayTotals
    return {
      id: r.id,
      date: iso(r.date),
      cashier: name.get(r.cashierId) ?? "—",
      total: totals.total,
      expectedCash: totals.expectedCash,
      countedCash: num(r.countedCash),
      variance: num(r.variance),
      note: r.note,
      receipts: totals.receipts,
    }
  })
}
