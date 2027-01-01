import "server-only"
import { z } from "zod"
import {
  accountCodes,
  ledger,
  matchBank,
  monthEnd,
  reconciliationStatement,
  type BankMatch,
} from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requireBooks, write } from "./accounts"
import { ledgerAccounts } from "./books"
import { journalEntries, postEntry } from "./journal"

// Bank reconciliation: the bank book for a month against the bank's own
// statement, uploaded as CSV. Rows match when the amount is the same within
// a few days (`matchBank`); what is left explains the difference between the
// two balances (`reconciliationStatement`). Charges the bank took that the
// books don't have yet can be posted from here.

/** Same amount within this many days counts as a match. */
export const MATCH_WINDOW_DAYS = 3

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

export type BankBookRow = {
  id: string
  date: string
  number: string
  narration: string
  /** Receipts positive, payments negative. */
  amount: number
}

export type StatementRow = {
  id: string
  date: string
  description: string
  amount: number
}

export type Reconciliation = {
  account: { code: string; name: string }
  month: string
  book: BankBookRow[]
  statement: StatementRow[]
  /** The statement's closing balance: the book's opening balance plus the statement's movements. */
  statementBalance: number
  matches: BankMatch[]
  summary: ReturnType<typeof reconciliationStatement>
}

async function bankAccount(ctx: Context, code: string) {
  const account = (await ledgerAccounts(ctx)).find(
    (a) => a.code === code && a.isBank,
  )
  if (!account) throw new ActionError("Choose a bank account.")
  return account
}

/** The month's bank book, statement lines and their matches for one bank account. */
export async function reconciliationFor(
  ctx: Context,
  accountCode: string,
  month: string,
): Promise<Reconciliation> {
  await requireBooks(ctx)
  const account = await bankAccount(ctx, accountCode)
  const from = `${month}-01`
  const to = monthEnd(month)
  const [entries, lines] = await Promise.all([
    journalEntries(ctx.db, { to }),
    ctx.db.bankStatementLine.findMany({
      where: { accountCode, date: { gte: new Date(from), lte: new Date(to) } },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
  ])
  const book = entries
    .filter((e) => e.date >= from)
    .flatMap((e) =>
      e.lines.flatMap((l, i) =>
        l.account === accountCode
          ? [
              {
                id: `${e.id}#${i}`,
                date: e.date,
                number: e.number,
                narration: e.narration,
                amount: l.debit - l.credit,
              },
            ]
          : [],
      ),
    )
  const statement = lines.map((l) => ({
    id: l.id,
    date: iso(l.date),
    description: l.description,
    amount: num(l.amount),
  }))
  const opening = ledger(entries, accountCode, from, to, "Asset").opening
  const statementBalance = opening + statement.reduce((n, s) => n + s.amount, 0)
  const matches = matchBank(book, statement, MATCH_WINDOW_DAYS)
  return {
    account: { code: account.code, name: account.name },
    month,
    book,
    statement,
    statementBalance,
    matches,
    summary: reconciliationStatement(statementBalance, matches),
  }
}

export const statementSchema = z.object({
  accountCode: z.string().min(1, "Choose a bank account."),
  rows: z
    .array(
      z.object({
        date: z.iso.date("Each row needs a date as YYYY-MM-DD."),
        description: z
          .string()
          .trim()
          .min(1, "Each row needs a description.")
          .max(200),
        amount: z
          .number()
          .refine((n) => n !== 0, "An amount of 0 is not a movement."),
      }),
    )
    .min(1, "The file has no rows.")
    .max(5000),
})

/** Adds a bank statement's rows; rows already imported (same date, description and amount) are skipped. */
export function importStatementFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ added: number; skipped: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: statementSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "bank_statement",
        recordId: input.accountCode,
        summary: `Bank statement imported for ${input.accountCode}: ${r.added} rows added, ${r.skipped} already there`,
      }),
    },
    async ({ tx }, input) => {
      const account = await tx.ledgerAccount.findFirst({
        where: { code: input.accountCode, isBank: true },
        select: { code: true },
      })
      if (!account) throw new ActionError("Choose a bank account.")
      if (input.rows.some((r) => r.date > campusToday()))
        throw new ActionError("The statement has a row dated in the future.")
      const dates = input.rows.map((r) => r.date).sort()
      const existing = await tx.bankStatementLine.findMany({
        where: {
          accountCode: account.code,
          date: { gte: new Date(dates[0]!), lte: new Date(dates.at(-1)!) },
        },
        select: { date: true, description: true, amount: true },
      })
      const key = (r: { date: string; description: string; amount: number }) =>
        `${r.date}|${r.description}|${r.amount}`
      // A bank can list two equal rows on one day (two fees of the same
      // amount), so equal rows are counted: each stored one skips one.
      const stored = new Map<string, number>()
      for (const e of existing) {
        const k = key({
          date: iso(e.date),
          description: e.description,
          amount: num(e.amount),
        })
        stored.set(k, (stored.get(k) ?? 0) + 1)
      }
      const fresh = input.rows.filter((r) => {
        const k = key(r)
        const left = stored.get(k) ?? 0
        if (!left) return true
        stored.set(k, left - 1)
        return false
      })
      if (fresh.length)
        await tx.bankStatementLine.createMany({
          data: fresh.map((r) => ({
            tenantId: ctx.tenantId,
            accountCode: account.code,
            date: new Date(r.date),
            description: r.description,
            amount: r.amount,
          })),
        })
      return { added: fresh.length, skipped: input.rows.length - fresh.length }
    },
    raw,
  )
}

export const chargesSchema = z.object({
  accountCode: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
})

/** Posts the bank charges the statement shows but the books don't have (Dr Bank charges, Cr the bank). */
export function postBankChargesFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; amount: number }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: chargesSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "journal_entry",
        recordId: r.id,
        summary: `Bank charges for ${input.month} posted: ${r.amount} (${r.number})`,
      }),
    },
    async ({ tx }, input) => {
      const rec = await reconciliationFor(ctx, input.accountCode, input.month)
      const amount = Math.round(rec.summary.chargesNotInBooks)
      if (amount <= 0)
        throw new ActionError(
          "There are no bank charges left to post for this month.",
        )
      const end = monthEnd(input.month)
      const today = campusToday()
      const posted = await postEntry(tx, ctx, {
        kind: "BPV",
        date: end < today ? end : today,
        narration: `Bank charges for ${input.month} from the statement`,
        source: "Manual",
        lines: [
          { account: accountCodes.bankCharges, debit: amount, credit: 0 },
          { account: rec.account.code, debit: 0, credit: amount },
        ],
      })
      return { ...posted, amount }
    },
    raw,
  )
}
