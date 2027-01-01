import "server-only"
import { z } from "zod"
import { postings } from "@/lib/accounting-rules"
import {
  expenseCategories,
  paymentMethods,
  toPkr,
  type ExpenseCategory,
  type PaymentMethod,
} from "@/lib/finance-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { nextId } from "@/server/ids/next-id"
import { requireBooks, write } from "./accounts"
import { postEntry, reverseEntryTx } from "./journal"

// Expenses: running costs paid in cash or from the bank (salaries go through
// payroll in B5). Each one gets a number and posts Dr its category's expense
// account, Cr Cash or Bank, once the chart is set up; earlier ones are posted
// by "Post earlier fees and expenses". A mistake is voided: the posting is
// reversed and the expense no longer counts. Bills are attached with file
// uploads (B4).

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const methodEnum = {
  Cash: "CASH",
  "Bank transfer": "BANK_TRANSFER",
  Card: "CARD",
  Cheque: "CHEQUE",
  Online: "ONLINE",
} as const satisfies Record<PaymentMethod, string>
const methodLabel = Object.fromEntries(
  Object.entries(methodEnum).map(([label, value]) => [value, label]),
) as Record<(typeof methodEnum)[PaymentMethod], PaymentMethod>

export type ExpenseRow = {
  id: string
  number: string
  date: string
  category: ExpenseCategory
  description: string
  vendor: string
  amount: number
  currency: Currency
  /** PKR at the fixed rates. */
  amountPkr: number
  method: PaymentMethod
  recordedBy: string
  voided: boolean
  /** Posted to the books (false before the chart is set up). */
  posted: boolean
}

export async function listExpenses(
  ctx: Context,
  filter: { from?: string; to?: string } = {},
): Promise<ExpenseRow[]> {
  await requireBooks(ctx)
  const spentOn =
    filter.from || filter.to
      ? {
          ...(filter.from ? { gte: new Date(filter.from) } : {}),
          ...(filter.to ? { lte: new Date(filter.to) } : {}),
        }
      : undefined
  const [rows, posted] = await Promise.all([
    ctx.db.expense.findMany({
      where: spentOn ? { spentOn } : {},
      orderBy: [{ spentOn: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        number: true,
        spentOn: true,
        category: true,
        description: true,
        vendor: true,
        amount: true,
        currency: true,
        method: true,
        status: true,
        recordedBy: { select: { name: true } },
      },
    }),
    ctx.db.journalEntry.findMany({
      where: { source: "EXPENSES" },
      select: { sourceId: true },
    }),
  ])
  const live = new Set(posted.map((p) => p.sourceId))
  return rows.map((e) => ({
    id: e.id,
    number: e.number,
    date: iso(e.spentOn),
    category: e.category as ExpenseCategory,
    description: e.description,
    vendor: e.vendor ?? "—",
    amount: num(e.amount),
    currency: e.currency,
    amountPkr: toPkr(num(e.amount), e.currency),
    method: methodLabel[e.method],
    recordedBy: e.recordedBy.name,
    voided: e.status === "REJECTED",
    posted: live.has(e.id),
  }))
}

/**
 * PKR spent in a month ("YYYY-MM"), counted the way the books do: expenses by
 * the day paid (voided ones left out), vendor bills by bill date, and payroll
 * (tax included) by the day it was paid.
 */
export async function spentInMonth(
  ctx: Context,
  month: string,
): Promise<number> {
  await requireBooks(ctx)
  const inMonth = { gte: new Date(`${month}-01`), lt: nextMonth(month) }
  const [expenses, bills, payslips] = await Promise.all([
    ctx.db.expense.findMany({
      where: { status: { not: "REJECTED" }, spentOn: inMonth },
      select: { amount: true, currency: true },
    }),
    ctx.db.bill.findMany({ where: { date: inMonth }, select: { total: true } }),
    ctx.db.payslip.findMany({
      where: { run: { status: "PAID", paidOn: inMonth } },
      select: { net: true, tax: true },
    }),
  ])
  return (
    expenses.reduce((n, e) => n + toPkr(num(e.amount), e.currency), 0) +
    bills.reduce((n, b) => n + num(b.total), 0) +
    payslips.reduce((n, p) => n + num(p.net) + num(p.tax), 0)
  )
}

const nextMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number]
  return new Date(
    m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`,
  )
}

/** Posts an expense to the books once; nothing when the books are not open yet. */
export async function postExpense(
  tx: TenantTx,
  ctx: Context,
  expenseId: string,
): Promise<boolean> {
  if (!ctx.modules.has("accounting") || !(await tx.ledgerAccount.count()))
    return false
  const done = await tx.journalEntry.findFirst({
    where: { source: "EXPENSES", sourceId: expenseId },
    select: { id: true },
  })
  if (done) return false
  const e = await tx.expense.findFirstOrThrow({ where: { id: expenseId } })
  if (e.status === "REJECTED") return false
  const entry = postings.expense({
    id: e.id,
    date: iso(e.spentOn),
    amountPkr: toPkr(num(e.amount), e.currency),
    method: methodLabel[e.method],
    category: e.category,
    description:
      `${e.number}: ${e.description}${e.vendor ? ` — ${e.vendor}` : ""}`.slice(
        0,
        300,
      ),
  })
  await postEntry(tx, ctx, { ...entry, source: "Expenses", sourceId: e.id })
  return true
}

export const expenseSchema = z.object({
  category: z.enum(expenseCategories, "Choose a category."),
  description: z
    .string()
    .trim()
    .min(3, "Say what the expense is for.")
    .max(255),
  vendor: z.string().trim().max(120).default(""),
  amount: z.coerce
    .number()
    .int("Use a whole amount.")
    .positive("Enter the amount."),
  currency: z.enum(["PKR", "SAR", "EUR"]).default("PKR"),
  method: z.enum(paymentMethods as [PaymentMethod, ...PaymentMethod[]]),
  spentOn: z.iso.date("Enter the date paid."),
})

export function recordExpenseFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; posted: boolean }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: expenseSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "expense",
        recordId: r.id,
        summary: `Expense ${r.number}: ${input.amount} ${input.currency} · ${input.category}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.spentOn > campusToday())
        throw new ActionError("The date paid cannot be in the future.", {
          spentOn: ["The date paid cannot be in the future."],
        })
      const number = await nextId(tx, ctx.tenantId, "expense", {
        prefix: "",
        year: Number(input.spentOn.slice(0, 4)),
      })
      const e = await tx.expense.create({
        data: {
          tenantId: ctx.tenantId,
          number,
          category: input.category,
          description: input.description,
          vendor: input.vendor || null,
          amount: input.amount,
          currency: input.currency,
          method: methodEnum[input.method],
          spentOn: new Date(input.spentOn),
          recordedById: ctx.viewer!.membershipId,
        },
        select: { id: true },
      })
      const posted = await postExpense(tx, ctx, e.id)
      return { id: e.id, number, posted }
    },
    raw,
  )
}

export const voidExpenseSchema = z.object({
  expenseId: z.string().min(1),
  reason: z.string().trim().min(3, "Say why the expense is voided.").max(120),
})

export function voidExpenseFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: voidExpenseSchema,
      audit: (input, r) => ({
        action: "update",
        module: "accounting",
        recordType: "expense",
        recordId: r.id,
        summary: `Expense ${r.number} voided: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const e = await tx.expense.findFirst({
        where: { id: input.expenseId },
        select: { id: true, number: true, status: true },
      })
      if (!e) throw new ActionError("This expense no longer exists.")
      if (e.status === "REJECTED")
        throw new ActionError("This expense is already voided.")
      const posting = await tx.journalEntry.findFirst({
        where: { source: "EXPENSES", sourceId: e.id, reversedById: null },
        orderBy: { postedAt: "asc" },
        select: { id: true },
      })
      if (posting)
        await reverseEntryTx(
          tx,
          ctx,
          posting.id,
          campusToday(),
          `expense voided: ${input.reason}`,
        )
      await tx.expense.update({
        where: { id: e.id },
        data: { status: "REJECTED" },
      })
      return { id: e.id, number: e.number }
    },
    raw,
  )
}
