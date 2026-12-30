import "server-only"
import { z } from "zod"
import { profitAndLoss } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { listFinancialYears, requireBooks, write } from "./accounts"
import { ledgerAccounts } from "./books"
import { journalEntries } from "./journal"

// Yearly expense budgets per account, optionally per cost centre, against
// what the books show as spent in that year so far. One budget per year,
// account and cost centre; a closed year's budgets no longer change.

const num = (v: unknown) => Number(v)

export type BudgetLine = {
  key: string
  account: string
  accountName: string
  /** Cost-centre code, or null for the whole institute. */
  costCentre: string | null
  centreName: string | null
  budget: number
  actual: number
}

export type BudgetYear = {
  year: {
    id: string
    name: string
    startsOn: string
    endsOn: string
    closed: boolean
  }
  lines: BudgetLine[]
}

/** Every active expense account for the year (whole institute), plus any cost-centre budgets. */
export async function listBudgets(
  ctx: Context,
  yearId?: string,
): Promise<BudgetYear | null> {
  await requireBooks(ctx)
  const years = await listFinancialYears(ctx)
  const today = campusToday()
  const year =
    years.find((y) => y.id === yearId) ??
    years.find((y) => y.startsOn <= today && y.endsOn >= today) ??
    years[0]
  if (!year) return null
  const to = year.endsOn < today ? year.endsOn : today
  const [accounts, entries, budgets, centres] = await Promise.all([
    ledgerAccounts(ctx),
    journalEntries(ctx.db, { to }),
    ctx.db.budget.findMany({ where: { yearId: year.id } }),
    ctx.db.costCentre.findMany({
      select: { id: true, code: true, name: true },
    }),
  ])
  const centreById = new Map(centres.map((c) => [c.id, c]))
  const actual = (code: string, centre: string | null) =>
    profitAndLoss(
      accounts,
      entries,
      year.startsOn,
      to,
      centre ?? undefined,
    ).expenses.find((r) => r.account.code === code)?.amount ?? 0
  const name = new Map(accounts.map((a) => [a.code, a.name]))
  const amountFor = (code: string, centreId: string | null) =>
    num(
      budgets.find((b) => b.accountCode === code && b.costCentreId === centreId)
        ?.amount ?? 0,
    )

  const whole: BudgetLine[] = accounts
    .filter((a) => a.type === "Expense" && a.active)
    .map((a) => ({
      key: `${a.code}|all`,
      account: a.code,
      accountName: a.name,
      costCentre: null,
      centreName: null,
      budget: amountFor(a.code, null),
      actual: actual(a.code, null),
    }))
  const byCentre: BudgetLine[] = budgets
    .filter((b) => b.costCentreId)
    .map((b) => {
      const c = centreById.get(b.costCentreId!)
      return {
        key: `${b.accountCode}|${c?.code ?? b.costCentreId}`,
        account: b.accountCode,
        accountName: name.get(b.accountCode) ?? b.accountCode,
        costCentre: c?.code ?? null,
        centreName: c?.name ?? null,
        budget: num(b.amount),
        actual: actual(b.accountCode, c?.code ?? null),
      }
    })
  return {
    year,
    lines: [...whole, ...byCentre].sort((a, b) =>
      a.account.localeCompare(b.account),
    ),
  }
}

export const budgetsSchema = z.object({
  yearId: z.string().min(1),
  lines: z
    .array(
      z.object({
        accountCode: z.string().min(1),
        costCentre: z.string().trim().optional(),
        amount: z.coerce
          .number()
          .int("Use whole rupees.")
          .min(0)
          .max(9_999_999_999, "A budget can be at most Rs 9,999,999,999."),
      }),
    )
    .min(1)
    .max(500),
})

/** Saves a year's budgets; a line set to 0 removes that budget. */
export function saveBudgetsFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ saved: number; total: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: budgetsSchema,
      audit: (input, r) => ({
        action: "update",
        module: "accounting",
        recordType: "budget",
        recordId: input.yearId,
        summary: `Budgets saved: ${r.saved} lines, ${r.total} in all`,
      }),
    },
    async ({ tx }, input) => {
      const year = await tx.financialYear.findFirst({
        where: { id: input.yearId },
        select: { id: true, closedAt: true },
      })
      if (!year) throw new ActionError("This financial year no longer exists.")
      if (year.closedAt)
        throw new ActionError(
          "This financial year is closed; its budgets can't change.",
        )
      const [accounts, centres] = await Promise.all([
        tx.ledgerAccount.findMany({ select: { code: true, type: true } }),
        tx.costCentre.findMany({ select: { id: true, code: true } }),
      ])
      let saved = 0
      let total = 0
      for (const l of input.lines) {
        const account = accounts.find((a) => a.code === l.accountCode)
        if (!account)
          throw new ActionError(
            `Account ${l.accountCode} is not in the chart of accounts.`,
          )
        if (account.type !== "EXPENSE" && account.type !== "INCOME")
          throw new ActionError(
            `Account ${l.accountCode} is not an income or expense account.`,
          )
        const centreId = l.costCentre
          ? centres.find((c) => c.code === l.costCentre)?.id
          : null
        if (centreId === undefined)
          throw new ActionError(`Cost centre ${l.costCentre} does not exist.`)
        const existing = await tx.budget.findFirst({
          where: {
            yearId: year.id,
            accountCode: l.accountCode,
            costCentreId: centreId,
          },
          select: { id: true },
        })
        if (!l.amount) {
          if (existing) await tx.budget.delete({ where: { id: existing.id } })
          continue
        }
        if (existing)
          await tx.budget.update({
            where: { id: existing.id },
            data: { amount: l.amount },
          })
        else
          await tx.budget.create({
            data: {
              tenantId: ctx.tenantId,
              yearId: year.id,
              accountCode: l.accountCode,
              costCentreId: centreId,
              amount: l.amount,
            },
          })
        saved += 1
        total += l.amount
      }
      return { saved, total }
    },
    raw,
  )
}
