import "server-only"
import { z } from "zod"
import {
  monthEnd,
  reversalBlock,
  reverseEntry,
  voucherError,
  voucherKinds,
  type EntrySource,
  type JournalEntry,
  type JournalLine,
  type VoucherKind,
} from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { nextId } from "@/server/ids/next-id"
import { closedUpTo, requireBooks, requireChart, write } from "./accounts"

// The journal. `postEntry` is the only way an entry is written: it checks the
// voucher balances and is not in a closed year, that every account exists and
// is active, that it does not pay out more cash than the office holds, numbers
// it per voucher kind and stores it. Entries are never edited; a mistake is
// undone with a reversing entry.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const sourceEnum = {
  Fees: "FEES",
  Expenses: "EXPENSES",
  Payroll: "PAYROLL",
  Depreciation: "DEPRECIATION",
  Bills: "BILLS",
  Manual: "MANUAL",
  "Year close": "YEAR_CLOSE",
} as const satisfies Record<EntrySource, string>
const sourceLabel = Object.fromEntries(
  Object.entries(sourceEnum).map(([label, value]) => [value, label]),
) as Record<(typeof sourceEnum)[EntrySource], EntrySource>

/** An entry about to be posted; the number is given by `postEntry`. */
export type NewEntry = Omit<JournalEntry, "id" | "number"> & {
  source: EntrySource
  sourceId?: string | null
}

const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString("en-PK")}`

/**
 * Refuses an entry that would take a cash account below zero: the office
 * cannot pay out more cash than it holds. Bank accounts may go overdrawn.
 */
async function requireCashOnHand(
  tx: TenantTx,
  tenantId: string,
  entry: NewEntry,
  cashAccounts: { code: string; name: string }[],
) {
  for (const account of cashAccounts) {
    const change = entry.lines
      .filter((l) => l.account === account.code)
      .reduce((n, l) => n + l.debit - l.credit, 0)
    if (change >= 0) continue
    const sum = await tx.journalLine.aggregate({
      where: { accountCode: account.code, entry: { tenantId } },
      _sum: { debit: true, credit: true },
    })
    const onHand = num(sum._sum.debit ?? 0) - num(sum._sum.credit ?? 0)
    if (onHand + change < 0)
      throw new ActionError(
        `Not enough cash: ${account.name} has ${rupees(Math.max(onHand, 0))}, ` +
          `this pays out ${rupees(-change)}. Record the cash coming in first ` +
          `(for cash already in hand, post a journal voucher: debit ${account.name}, credit Owner's capital).`,
      )
  }
}

/**
 * Posts one journal entry inside the caller's transaction. Lines carry
 * account codes and cost-centre codes, as in the accounting rules. A
 * reversal skips the cash check, so a wrong receipt can always be cancelled.
 */
export async function postEntry(
  tx: TenantTx,
  ctx: Context,
  entry: NewEntry,
  options: { reversal?: boolean } = {},
): Promise<{ id: string; number: string }> {
  await requireChart(tx)
  const problem = voucherError(entry, await closedUpTo(tx))
  if (problem) throw new ActionError(problem)
  const codes = [...new Set(entry.lines.map((l) => l.account))]
  const accounts = await tx.ledgerAccount.findMany({
    where: { code: { in: codes } },
    select: { code: true, name: true, active: true, isCash: true },
  })
  for (const code of codes) {
    const a = accounts.find((x) => x.code === code)
    if (!a)
      throw new ActionError(`Account ${code} is not in the chart of accounts.`)
    if (!a.active) throw new ActionError(`Account ${code} is switched off.`)
  }
  if (!options.reversal)
    await requireCashOnHand(
      tx,
      ctx.tenantId,
      entry,
      accounts.filter((a) => a.isCash),
    )
  const centreCodes = [
    ...new Set(
      entry.lines.flatMap((l) => (l.costCentre ? [l.costCentre] : [])),
    ),
  ]
  const centres = centreCodes.length
    ? await tx.costCentre.findMany({
        where: { code: { in: centreCodes } },
        select: { id: true, code: true },
      })
    : []
  const centreId = new Map(centres.map((c) => [c.code, c.id]))
  for (const code of centreCodes)
    if (!centreId.has(code))
      throw new ActionError(`Cost centre ${code} does not exist.`)

  const number = await nextId(
    tx,
    ctx.tenantId,
    entry.kind.toLowerCase() as Lowercase<VoucherKind>,
    {
      prefix: entry.kind,
      year: Number(entry.date.slice(0, 4)),
    },
  )
  return tx.journalEntry.create({
    data: {
      tenantId: ctx.tenantId,
      number,
      kind: entry.kind,
      date: new Date(entry.date),
      narration: entry.narration,
      source: sourceEnum[entry.source],
      sourceId: entry.sourceId ?? null,
      postedBy: ctx.viewer!.membershipId,
      lines: {
        create: entry.lines.map((l) => ({
          accountCode: l.account,
          debit: l.debit,
          credit: l.credit,
          costCentreId: l.costCentre ? centreId.get(l.costCentre)! : null,
          memo: l.memo ?? null,
        })),
      },
    },
    select: { id: true, number: true },
  })
}

/**
 * Posts the reversal of an entry (every line's debit and credit swapped) and
 * marks the original reversed. Shared by "Reverse" and by voided fee receipts.
 */
export async function reverseEntryTx(
  tx: TenantTx,
  ctx: Context,
  entryId: string,
  date: string,
  reason: string,
): Promise<{ id: string; number: string }> {
  const original = await tx.journalEntry.findFirst({
    where: { id: entryId },
    select: entrySelect,
  })
  if (!original) throw new ActionError("This voucher no longer exists.")
  if (original.reversedById)
    throw new ActionError(`${original.number} is already reversed.`)
  if (original.source === "YEAR_CLOSE")
    throw new ActionError("A year-close entry cannot be reversed.")
  if (date < iso(original.date))
    throw new ActionError(
      "A reversal cannot be dated before the voucher it cancels.",
    )
  const centres = await centreCodes(tx)
  const reversal = reverseEntry(toEntry(original, centres), date)
  const posted = await postEntry(
    tx,
    ctx,
    {
      kind: reversal.kind,
      date: reversal.date,
      narration: `${reversal.narration} (${reason})`.slice(0, 300),
      lines: reversal.lines,
      source: sourceLabel[original.source],
      // A cancelled depreciation month is free to run again.
      sourceId: original.source === "DEPRECIATION" ? null : original.sourceId,
    },
    { reversal: true },
  )
  await tx.journalEntry.update({
    where: { id: original.id },
    data: { reversedById: posted.id },
  })
  return posted
}

// ---- Reading ----

const entrySelect = {
  id: true,
  number: true,
  kind: true,
  date: true,
  narration: true,
  source: true,
  sourceId: true,
  postedAt: true,
  reversedById: true,
  lines: {
    orderBy: { id: "asc" as const },
    select: {
      accountCode: true,
      debit: true,
      credit: true,
      costCentreId: true,
      memo: true,
    },
  },
} as const

type EntryRow = {
  id: string
  number: string
  kind: VoucherKind
  date: Date
  narration: string
  source: (typeof sourceEnum)[EntrySource]
  sourceId: string | null
  reversedById: string | null
  lines: {
    accountCode: string
    debit: unknown
    credit: unknown
    costCentreId: string | null
    memo: string | null
  }[]
}

async function centreCodes(db: TenantDb | TenantTx) {
  const rows = await db.costCentre.findMany({
    select: { id: true, code: true },
  })
  return new Map(rows.map((c) => [c.id, c.code]))
}

function toEntry(e: EntryRow, centres: Map<string, string>): JournalEntry {
  return {
    id: e.id,
    number: e.number,
    kind: e.kind,
    date: iso(e.date),
    narration: e.narration,
    source: sourceLabel[e.source],
    lines: e.lines.map((l): JournalLine => ({
      account: l.accountCode,
      debit: num(l.debit),
      credit: num(l.credit),
      ...(l.costCentreId ? { costCentre: centres.get(l.costCentreId) } : {}),
      ...(l.memo ? { memo: l.memo } : {}),
    })),
  }
}

export type EntryView = JournalEntry & {
  sourceId: string | null
  /** Set when a later entry cancels this one. */
  reversedBy: string | null
}

/** Journal entries with their lines, oldest first (by date, then as posted), the order the accounting rules expect. */
export async function journalEntries(
  db: TenantDb | TenantTx,
  filter: { from?: string; to?: string; kind?: VoucherKind } = {},
): Promise<EntryView[]> {
  const date =
    filter.from || filter.to
      ? {
          ...(filter.from ? { gte: new Date(filter.from) } : {}),
          ...(filter.to ? { lte: new Date(filter.to) } : {}),
        }
      : undefined
  const [rows, centres] = await Promise.all([
    db.journalEntry.findMany({
      where: {
        ...(date ? { date } : {}),
        ...(filter.kind ? { kind: filter.kind } : {}),
      },
      orderBy: [{ date: "asc" }, { postedAt: "asc" }],
      select: entrySelect,
    }),
    centreCodes(db),
  ])
  const numbers = new Map(rows.map((r) => [r.id, r.number]))
  return rows.map((r) => ({
    ...toEntry(r, centres),
    sourceId: r.sourceId,
    reversedBy: r.reversedById
      ? (numbers.get(r.reversedById) ?? "a later voucher")
      : null,
  }))
}

export async function listEntries(
  ctx: Context,
  filter: { from?: string; to?: string; kind?: VoucherKind } = {},
): Promise<EntryView[]> {
  await requireBooks(ctx)
  return journalEntries(ctx.db, filter)
}

// ---- Manual vouchers ----

const kinds = voucherKinds.map((k) => k.kind) as [VoucherKind, ...VoucherKind[]]
const money = z.coerce
  .number()
  .int("Amounts must be whole rupees.")
  .min(0)
  .max(9_999_999_999)

export const voucherSchema = z.object({
  kind: z.enum(kinds),
  date: z.iso.date("Choose the voucher date."),
  narration: z.string().trim().min(3, "Add a narration.").max(300),
  lines: z
    .array(
      z.object({
        account: z.string().trim().min(1, "Every line needs an account."),
        debit: money,
        credit: money,
        costCentre: z.string().trim().optional(),
        memo: z.string().trim().max(200).optional(),
      }),
    )
    .min(2, "A voucher needs at least two lines.")
    .max(50),
})

export function postVoucherFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: voucherSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "journal_entry",
        recordId: r.id,
        summary: `Voucher ${r.number} posted: ${input.narration}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.date > campusToday())
        throw new ActionError("A voucher cannot be dated in the future.")
      return postEntry(tx, ctx, {
        kind: input.kind,
        date: input.date,
        narration: input.narration,
        source: "Manual",
        lines: input.lines.map((l) => ({
          account: l.account,
          debit: l.debit,
          credit: l.credit,
          ...(l.costCentre ? { costCentre: l.costCentre } : {}),
          ...(l.memo ? { memo: l.memo } : {}),
        })),
      })
    },
    raw,
  )
}

export const reverseSchema = z.object({
  entryId: z.string().min(1),
  date: z.iso.date("Choose the reversal date."),
  reason: z.string().trim().min(3, "Say why it is reversed.").max(120),
})

/** Takes a cancelled payment off its bill, so the bill is owed again. */
async function undoBillPayment(tx: TenantTx, entryId: string, billId: string) {
  // Updating the bill first locks its row, as in paying it.
  await tx.bill.update({ where: { id: billId }, data: { status: "OPEN" } })
  const gone = await tx.billPayment.deleteMany({ where: { entryId, billId } })
  if (!gone.count)
    throw new ActionError("This voucher is not a payment of an open bill.")
  if (await tx.billPayment.count({ where: { billId } }))
    await tx.bill.update({
      where: { id: billId },
      data: { status: "PART_PAID" },
    })
}

/** Only the last depreciation run can go, and not once an asset was sold on it. */
async function checkDepreciationUndo(tx: TenantTx, month: string) {
  const later = await tx.journalEntry.findFirst({
    where: {
      source: "DEPRECIATION",
      sourceId: { gt: month },
      reversedById: null,
    },
    select: { number: true },
  })
  if (later)
    throw new ActionError(
      `Reverse the later depreciation runs first (${later.number}).`,
    )
  const sold = await tx.fixedAsset.findFirst({
    where: { disposedOn: { gt: new Date(monthEnd(month)) } },
    select: { tag: true },
  })
  if (sold)
    throw new ActionError(
      `${sold.tag} was disposed of using this depreciation, so it can't be reversed.`,
    )
}

export function reverseEntryFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: reverseSchema,
      audit: (input, r) => ({
        action: "create",
        module: "accounting",
        recordType: "journal_entry",
        recordId: r.id,
        summary: `Voucher ${r.number} reverses an earlier entry: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      if (input.date > campusToday())
        throw new ActionError("A reversal cannot be dated in the future.")
      const entry = await tx.journalEntry.findFirst({
        where: { id: input.entryId },
        select: { id: true, kind: true, source: true, sourceId: true },
      })
      if (!entry) throw new ActionError("This voucher no longer exists.")
      const source = sourceLabel[entry.source]
      const block = reversalBlock({ ...entry, source })
      if (block) throw new ActionError(block)
      if (source === "Depreciation")
        await checkDepreciationUndo(tx, entry.sourceId!)
      const posted = await reverseEntryTx(
        tx,
        ctx,
        entry.id,
        input.date,
        input.reason,
      )
      if (source === "Bills")
        await undoBillPayment(tx, entry.id, entry.sourceId!)
      return posted
    },
    raw,
  )
}
