import "server-only"
import { z } from "zod"
import {
  accountCodes,
  closingEntry,
  depreciationSchedule,
  financialYearFor,
  monthEnd,
  yearCloseChecklist,
  type ChecklistItem,
  type JournalEntry,
} from "@/lib/accounting-rules"
import { addDays, campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { listFinancialYears, write, type FinancialYearRow } from "./accounts"
import { listAssets } from "./assets"
import { reconciliationFor } from "./bank"
import { ledgerAccounts } from "./books"
import { journalEntries, postEntry } from "./journal"

// Year close: once a financial year has ended and its checklist passes, its
// income and expenses are moved into retained earnings with one closing
// entry, the year is locked against new vouchers, and the next year opens.

export type YearView = FinancialYearRow & {
  /** The posted closing entry for a closed year, or the preview for an open one. */
  closing: JournalEntry
  /** Open years only. */
  checklist?: ChecklistItem[]
}

/** Months of the year in which some asset in use depreciates. */
async function depreciationMonths(
  ctx: Context,
  year: FinancialYearRow,
): Promise<string[]> {
  const months = new Set<string>()
  for (const a of await listAssets(ctx))
    for (const row of depreciationSchedule(a, year.endsOn))
      if (
        row.month >= year.startsOn.slice(0, 7) &&
        (!a.disposedOn || a.disposedOn > monthEnd(row.month))
      )
        months.add(row.month)
  return [...months]
}

/** Bank lines left unexplained in the year's last month, over every bank account. */
async function unreconciledLines(
  ctx: Context,
  year: FinancialYearRow,
): Promise<number> {
  const banks = (await ledgerAccounts(ctx)).filter((a) => a.isBank && a.active)
  let count = 0
  for (const b of banks) {
    const rec = await reconciliationFor(ctx, b.code, year.endsOn.slice(0, 7))
    count += rec.matches.filter((m) => m.status === "Not in books").length
  }
  return count
}

async function viewOf(ctx: Context, year: FinancialYearRow): Promise<YearView> {
  const [accounts, entries] = await Promise.all([
    ledgerAccounts(ctx),
    journalEntries(ctx.db, { to: year.endsOn }),
  ])
  if (year.closed) {
    const posted = entries.find(
      (e) => e.source === "Year close" && e.date === year.endsOn,
    )
    return {
      ...year,
      closing:
        posted ??
        closingEntry(
          accounts,
          entries,
          year.startsOn,
          year.endsOn,
          accountCodes.retainedEarnings,
        ),
    }
  }
  const [months, unreconciled] = await Promise.all([
    depreciationMonths(ctx, year),
    unreconciledLines(ctx, year),
  ])
  return {
    ...year,
    closing: closingEntry(
      accounts,
      entries,
      year.startsOn,
      year.endsOn,
      accountCodes.retainedEarnings,
    ),
    checklist: yearCloseChecklist({
      accounts,
      entries,
      year,
      today: campusToday(),
      unreconciledBankLines: unreconciled,
      draftVouchers: 0,
      depreciationMonths: months,
    }),
  }
}

/** Every financial year, oldest first, with its checklist or closing entry. */
export async function listYearViews(ctx: Context): Promise<YearView[]> {
  const years = (await listFinancialYears(ctx)).sort((a, b) =>
    a.startsOn.localeCompare(b.startsOn),
  )
  return Promise.all(years.map((y) => viewOf(ctx, y)))
}

export const closeYearSchema = z.object({ yearId: z.string().min(1) })

export function closeYearFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ voucher: string; profit: number; next: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: closeYearSchema,
      audit: (_input, r) => ({
        action: "update",
        module: "accounting",
        recordType: "financial_year",
        recordId: _input.yearId,
        summary: `Financial year closed (${r.voucher}): ${r.profit >= 0 ? "profit" : "loss"} ${Math.abs(r.profit)} to retained earnings; ${r.next} open`,
      }),
    },
    async ({ tx }, input) => {
      const years = await listFinancialYears(ctx)
      const year = years.find((y) => y.id === input.yearId)
      if (!year) throw new ActionError("This financial year no longer exists.")
      if (year.closed) throw new ActionError(`${year.name} is already closed.`)
      const earlier = years.find((y) => !y.closed && y.startsOn < year.startsOn)
      if (earlier) throw new ActionError(`Close ${earlier.name} first.`)
      const view = await viewOf(ctx, year)
      const failing = view.checklist?.find((i) => !i.ok)
      if (failing) throw new ActionError(`${failing.label}: ${failing.detail}`)

      let voucher = "—"
      const retained = view.closing.lines.find(
        (l) => l.account === accountCodes.retainedEarnings,
      )
      const profit = retained ? retained.credit - retained.debit : 0
      if (view.closing.lines.length >= 2)
        voucher = (
          await postEntry(tx, ctx, {
            ...view.closing,
            source: "Year close",
            sourceId: year.id,
          })
        ).number
      await tx.financialYear.update({
        where: { id: year.id },
        data: { closedAt: new Date(), closedBy: ctx.viewer!.membershipId },
      })
      // Open the following year if nobody has yet.
      const next = financialYearFor(addDays(year.endsOn, 1))
      const exists = years.find((y) => y.startsOn === next.startsOn)
      if (!exists)
        await tx.financialYear.create({
          data: {
            tenantId: ctx.tenantId,
            name: next.name,
            startsOn: new Date(next.startsOn),
            endsOn: new Date(next.endsOn),
          },
        })
      return { voucher, profit, next: exists?.name ?? next.name }
    },
    raw,
  )
}
