import "server-only"
import { z } from "zod"
import { accountCodes, postings } from "@/lib/accounting-rules"
import { toPkr, type PaymentMethod } from "@/lib/finance-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { runAction, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requireBooks, write } from "./accounts"
import { postExpense } from "./expenses"
import { postEntry, reverseEntryTx } from "./journal"

// Automatic postings from fees, on a cash basis (B3c Call 2): a receipt is
// Dr Cash/Bank, Cr Fee income; a voided receipt is reversed; a refund paid
// out is Dr Fee income, Cr Cash/Bank. Nothing is posted until the chart is
// set up (Call 3) or when the accounting module is off; `postEarlierFor`
// catches up. Each item is found by its source and id, so it posts once.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const methodLabel: Record<string, PaymentMethod> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
}

/** Whether automatic postings run: the accounting module is on and the chart exists. */
async function booksOpen(tx: TenantTx, ctx: Context): Promise<boolean> {
  if (!ctx.modules.has("accounting")) return false
  return (await tx.ledgerAccount.count()) > 0
}

const postedFor = (tx: TenantTx, sourceId: string) =>
  tx.journalEntry.findFirst({
    where: { source: "FEES", sourceId },
    orderBy: { postedAt: "asc" },
    select: { id: true, reversedById: true },
  })

/** Posts a fee receipt to the books (once). */
export async function postFeePayment(
  tx: TenantTx,
  ctx: Context,
  paymentId: string,
): Promise<boolean> {
  if (!(await booksOpen(tx, ctx)) || (await postedFor(tx, paymentId)))
    return false
  const p = await tx.payment.findFirstOrThrow({
    where: { id: paymentId },
    select: {
      id: true,
      amount: true,
      currency: true,
      method: true,
      paidOn: true,
      receipt: { select: { number: true } },
    },
  })
  const e = postings.feePayment({
    id: p.id,
    date: iso(p.paidOn),
    amountPkr: toPkr(num(p.amount), p.currency as Currency),
    method: methodLabel[p.method] ?? "Cash",
    receipt: p.receipt?.number ?? p.id,
  })
  await postEntry(tx, ctx, { ...e, source: "Fees", sourceId: p.id })
  return true
}

/** Cancels a voided receipt's posting with a reversal dated `date`. */
export async function reverseFeePayment(
  tx: TenantTx,
  ctx: Context,
  paymentId: string,
  date: string,
): Promise<boolean> {
  if (!(await booksOpen(tx, ctx))) return false
  const posted = await postedFor(tx, paymentId)
  if (!posted || posted.reversedById) return false
  await reverseEntryTx(tx, ctx, posted.id, date, "receipt voided")
  return true
}

/** Posts a refund paid out: Dr Fee income, Cr Cash or Bank (once). */
export async function postRefund(
  tx: TenantTx,
  ctx: Context,
  refundId: string,
): Promise<boolean> {
  if (!(await booksOpen(tx, ctx)) || (await postedFor(tx, refundId)))
    return false
  const r = await tx.refund.findFirstOrThrow({
    where: { id: refundId },
    select: {
      id: true,
      number: true,
      amount: true,
      method: true,
      paidOn: true,
      invoice: { select: { currency: true } },
    },
  })
  const cash = r.method === "CASH"
  const amount = Math.round(
    toPkr(num(r.amount), r.invoice.currency as Currency),
  )
  const method = methodLabel[r.method ?? "BANK_TRANSFER"] ?? "Bank transfer"
  await postEntry(tx, ctx, {
    kind: cash ? "CPV" : "BPV",
    date: r.paidOn ? iso(r.paidOn) : campusToday(),
    narration: `Fee refund ${r.number} paid (${method})`,
    source: "Fees",
    sourceId: r.id,
    lines: [
      { account: accountCodes.feeIncome, debit: amount, credit: 0 },
      {
        account: cash ? accountCodes.cash : accountCodes.bank,
        debit: 0,
        credit: amount,
      },
    ],
  })
  return true
}

export type BooksGap = {
  /** Whether the chart of accounts is set up. */
  chart: boolean
  payments: number
  refunds: number
  expenses: number
}

/** Standing receipts, paid refunds and expenses the books don't have yet. */
export async function booksGap(ctx: Context): Promise<BooksGap> {
  await requireBooks(ctx)
  if (!ctx.modules.has("accounting"))
    return { chart: true, payments: 0, refunds: 0, expenses: 0 }
  const [accounts, posted, payments, refunds, expenses] = await Promise.all([
    ctx.db.ledgerAccount.count(),
    ctx.db.journalEntry.findMany({
      where: { source: { in: ["FEES", "EXPENSES"] } },
      select: { sourceId: true },
    }),
    ctx.db.payment.findMany({
      where: { receipt: { voidedAt: null } },
      select: { id: true },
    }),
    ctx.db.refund.findMany({ where: { status: "PAID" }, select: { id: true } }),
    ctx.db.expense.findMany({
      where: { status: { not: "REJECTED" } },
      select: { id: true },
    }),
  ])
  const done = new Set(posted.map((p) => p.sourceId))
  const missing = (rows: { id: string }[]) =>
    rows.filter((r) => !done.has(r.id)).length
  return {
    chart: accounts > 0,
    payments: missing(payments),
    refunds: missing(refunds),
    expenses: missing(expenses),
  }
}

export type CatchUp = {
  payments: number
  reversals: number
  refunds: number
  expenses: number
}

/**
 * Posts every fee receipt, voided receipt and paid refund recorded before
 * the chart was set up, and expenses. Running it again posts nothing.
 */
export function postEarlierFor(ctx: Context): Promise<ActionResult<CatchUp>> {
  return runAction(
    ctx,
    {
      ...write,
      input: z.object({}),
      audit: (_input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "journal_entry",
        recordId: "",
        summary: `Earlier items posted: ${r.payments} receipts, ${r.reversals} voided receipts, ${r.refunds} refunds, ${r.expenses} expenses`,
      }),
    },
    async ({ tx }) => {
      const out: CatchUp = {
        payments: 0,
        reversals: 0,
        refunds: 0,
        expenses: 0,
      }
      if (!(await booksOpen(tx, ctx))) return out
      const [payments, refunds, expenses] = await Promise.all([
        tx.payment.findMany({
          orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }],
          select: { id: true, receipt: { select: { voidedAt: true } } },
        }),
        tx.refund.findMany({
          where: { status: "PAID" },
          orderBy: { paidOn: "asc" },
          select: { id: true },
        }),
        tx.expense.findMany({
          where: { status: { not: "REJECTED" } },
          orderBy: { spentOn: "asc" },
          select: { id: true },
        }),
      ])
      for (const p of payments) {
        if (!p.receipt?.voidedAt) {
          if (await postFeePayment(tx, ctx, p.id)) out.payments += 1
          continue
        }
        // A voided receipt never posted nets to nothing; one posted earlier is reversed.
        if (await reverseFeePayment(tx, ctx, p.id, campusToday()))
          out.reversals += 1
      }
      for (const r of refunds)
        if (await postRefund(tx, ctx, r.id)) out.refunds += 1
      for (const e of expenses)
        if (await postExpense(tx, ctx, e.id)) out.expenses += 1
      return out
    },
    {},
  )
}
