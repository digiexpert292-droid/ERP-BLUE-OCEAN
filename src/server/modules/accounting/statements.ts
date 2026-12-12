import "server-only"
import {
  accountCodes,
  balanceSheet,
  financialYearFor,
  profitAndLoss,
  trialBalance,
  yearStartFor,
  type Account,
  type JournalEntry,
} from "@/lib/accounting-rules"
import { addMonths, toPkr } from "@/lib/finance-rules"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { requireBooks } from "./accounts"
import { ledgerAccounts } from "./books"
import { journalEntries } from "./journal"

// Financial statements straight from the journal, with the accounting rules.
// Amounts are PKR. The income-vs-expense figures leave out year-close
// entries (they only move the year's profit to retained earnings).

async function books(
  ctx: Context,
  to?: string,
): Promise<{ accounts: Account[]; entries: JournalEntry[] }> {
  await requireBooks(ctx)
  const [accounts, entries] = await Promise.all([
    ledgerAccounts(ctx),
    journalEntries(ctx.db, to ? { to } : {}),
  ])
  return { accounts, entries }
}

export async function trialBalanceFor(ctx: Context, period: { asOf: string }) {
  const { accounts, entries } = await books(ctx, period.asOf)
  return trialBalance(accounts, entries, period.asOf)
}

export async function profitAndLossFor(
  ctx: Context,
  period: { from: string; to: string; costCentre?: string },
) {
  const { accounts, entries } = await books(ctx, period.to)
  return profitAndLoss(
    accounts,
    entries,
    period.from,
    period.to,
    period.costCentre,
  )
}

export async function balanceSheetFor(ctx: Context, period: { asOf: string }) {
  const { accounts, entries } = await books(ctx, period.asOf)
  return balanceSheet(accounts, entries, period.asOf, yearStartFor(period.asOf))
}

export type IncomeExpenseMonth = {
  month: string
  label: string
  income: number
  /** All expenses, payroll included. */
  expenses: number
  /** Salaries posted (from B5 payroll). */
  payroll: number
  other: number
  net: number
}

/** The months of the current financial year up to this one ("YYYY-MM"). */
export function yearMonths(today = campusToday()): string[] {
  const start = financialYearFor(today).startsOn
  const months: string[] = []
  for (
    let m = start.slice(0, 7);
    m <= today.slice(0, 7);
    m = addMonths(`${m}-01`, 1).slice(0, 7)
  )
    months.push(m)
  return months
}

const label = (month: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  )

/** Income and expenses per month from the journal, in PKR. */
export async function monthlyIncomeExpense(
  ctx: Context,
  months: string[] = yearMonths(),
): Promise<IncomeExpenseMonth[]> {
  const { accounts, entries } = await books(ctx)
  const type = new Map(accounts.map((a) => [a.code, a.type]))
  const rows = new Map(
    months.map((m) => [m, { income: 0, expenses: 0, payroll: 0 }]),
  )
  for (const e of entries) {
    if (e.source === "Year close") continue
    const row = rows.get(e.date.slice(0, 7))
    if (!row) continue
    for (const l of e.lines) {
      const t = type.get(l.account)
      if (t === "Income") row.income += l.credit - l.debit
      if (t === "Expense") {
        row.expenses += l.debit - l.credit
        if (l.account === accountCodes.salaries)
          row.payroll += l.debit - l.credit
      }
    }
  }
  return months.map((month) => {
    const r = rows.get(month)!
    return {
      month,
      label: label(month),
      income: r.income,
      expenses: r.expenses,
      payroll: r.payroll,
      other: r.expenses - r.payroll,
      net: r.income - r.expenses,
    }
  })
}

/** Fee receipts in a period by programme (PKR, voided receipts left out). */
export async function feeIncomeByProgramme(
  ctx: Context,
  period: { from: string; to: string },
): Promise<{ label: string; value: number }[]> {
  await requireBooks(ctx)
  const rows = await ctx.db.payment.findMany({
    where: {
      paidOn: { gte: new Date(period.from), lte: new Date(period.to) },
      receipt: { voidedAt: null },
    },
    select: {
      amount: true,
      currency: true,
      invoice: {
        select: {
          enrolment: {
            select: {
              batch: {
                select: {
                  course: {
                    select: { programme: { select: { shortName: true } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  const by = new Map<string, number>()
  for (const p of rows) {
    const name =
      p.invoice.enrolment?.batch.course.programme.shortName ?? "Other"
    by.set(name, (by.get(name) ?? 0) + toPkr(Number(p.amount), p.currency))
  }
  return [...by]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
}

/** Expenses in a period by expense account (PKR), payroll included. */
export async function expensesByAccount(
  ctx: Context,
  period: { from: string; to: string },
): Promise<{ label: string; value: number }[]> {
  const pl = await profitAndLossFor(ctx, period)
  return pl.expenses
    .filter((r) => r.amount !== 0)
    .map((r) => ({ label: r.account.name, value: r.amount }))
    .sort((a, b) => b.value - a.value)
}
