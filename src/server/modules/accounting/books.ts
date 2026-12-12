import "server-only"
import {
  forCostCentre,
  ledger,
  monthEnd,
  type Account,
} from "@/lib/accounting-rules"
import { ActionError } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { listAccounts, requireBooks } from "./accounts"
import { journalEntries } from "./journal"

// Ledgers read straight from the journal with the accounting rules: one
// account's movements for a period with an opening balance carried from
// everything before it, and the cash and bank books built the same way.

export type AccountLedger = ReturnType<typeof ledger> & { account: Account }

/** Accounts as the rules and the ledger screens take them. */
export async function ledgerAccounts(
  ctx: Context,
): Promise<(Account & { active: boolean })[]> {
  return (await listAccounts(ctx)).map((a) => ({
    code: a.code,
    name: a.name,
    type: a.type,
    isBank: a.isBank,
    isCash: a.isCash,
    active: a.active,
  }))
}

/** One account's ledger for a period, optionally one cost centre's lines only. */
export async function accountLedger(
  ctx: Context,
  code: string,
  period: { from: string; to: string; costCentre?: string },
): Promise<AccountLedger> {
  await requireBooks(ctx)
  const account = (await ledgerAccounts(ctx)).find((a) => a.code === code)
  if (!account)
    throw new ActionError(`Account ${code} is not in the chart of accounts.`)
  const entries = forCostCentre(
    await journalEntries(ctx.db, { to: period.to }),
    period.costCentre,
  )
  return {
    account,
    ...ledger(entries, account.code, period.from, period.to, account.type),
  }
}

/** The cash book, or one bank account's book, for a month ("YYYY-MM"). */
export async function bookFor(
  ctx: Context,
  book: "cash" | { bank: string },
  month: string,
): Promise<AccountLedger> {
  const accounts = await ledgerAccounts(ctx)
  const account =
    book === "cash"
      ? accounts.find((a) => a.isCash)
      : accounts.find((a) => a.isBank && a.code === book.bank)
  if (!account)
    throw new ActionError(
      book === "cash"
        ? "There is no cash account in the chart."
        : "Choose a bank account.",
    )
  return accountLedger(ctx, account.code, {
    from: `${month}-01`,
    to: monthEnd(month),
  })
}
