import { daysBetween } from "@/lib/finance-rules"
import { formatId } from "@/lib/settings-rules"
import { addDays } from "@/lib/time"

// Fee collection rules: challans, discounts, carry-forward, reconciliation and
// day close. Data-free; amounts are whole PKR, dates "YYYY-MM-DD".

export type ChallanCalc = {
  dueOn: string
  validUntil: string
  amount: number
  lateFee: number
}

/** What the bank collects on a day: the amount, plus the late fee after the due date; nothing once expired. */
export function challanAmount(
  c: ChallanCalc,
  paidOn: string,
): { payable: number; late: boolean; expired: boolean } {
  const late = paidOn > c.dueOn
  if (paidOn > c.validUntil) return { payable: 0, late, expired: true }
  return { payable: c.amount + (late ? c.lateFee : 0), late, expired: false }
}

export type SiblingPolicy = { second: number; thirdPlus: number }

/** Discount percent per child: the first admitted pays full, then the 2nd and 3rd-or-later rates. */
export function siblingDiscounts(
  children: { id: string; admittedOn: string }[],
  policy: SiblingPolicy,
): Record<string, number> {
  const ordered = [...children].sort((a, b) =>
    a.admittedOn.localeCompare(b.admittedOn),
  )
  return Object.fromEntries(
    ordered.map((c, i) => [
      c.id,
      i === 0 ? 0 : i === 1 ? policy.second : policy.thirdPlus,
    ]),
  )
}

/** Next bill after last term's balance: positive balance is arrears, negative is advance. */
export function carryForward(
  bill: number,
  balance: number,
): { payable: number; advanceLeft: number; arrears: number } {
  if (balance >= 0)
    return { payable: bill + balance, advanceLeft: 0, arrears: balance }
  const advance = -balance
  return {
    payable: Math.max(0, bill - advance),
    advanceLeft: Math.max(0, advance - bill),
    arrears: 0,
  }
}

export type DefaulterRule = { minDaysOverdue: number; minAmount: number }

export function isDefaulter(
  due: { dueOn: string; outstanding: number },
  today: string,
  rule: DefaulterRule,
): boolean {
  return (
    due.outstanding >= rule.minAmount &&
    daysBetween(due.dueOn, today) >= rule.minDaysOverdue
  )
}

export type BankRow = { date: string; reference: string; amount: number }
export type ReconcileStatus =
  "Matched" | "Amount differs" | "Duplicate" | "Unmatched"

const normalRef = (ref: string) => ref.replace(/\s/g, "").toUpperCase()

/** Matches bank rows to open challans by reference; nothing is assumed paid unless it matches exactly. */
export function reconcile(
  rows: BankRow[],
  open: { ref: string; payable: number }[],
): { row: BankRow; status: ReconcileStatus; ref?: string }[] {
  const byRef = new Map(open.map((o) => [normalRef(o.ref), o]))
  const seen = new Set<string>()
  return rows.map((row) => {
    const challan = byRef.get(normalRef(row.reference))
    if (!challan) return { row, status: "Unmatched" }
    if (seen.has(challan.ref))
      return { row, status: "Duplicate", ref: challan.ref }
    seen.add(challan.ref)
    return {
      row,
      status: row.amount === challan.payable ? "Matched" : "Amount differs",
      ref: challan.ref,
    }
  })
}

/** Bank-file rows from parsed CSV cells; rows without a numeric amount (the header, blanks) are dropped. */
export function bankRowsFrom(cells: string[][]): BankRow[] {
  return cells.flatMap(([date = "", reference = "", amount = ""]) => {
    const n = Number(amount.replace(/,/g, "").trim())
    return amount.trim() && Number.isFinite(n)
      ? [{ date: date.trim(), reference: reference.trim(), amount: n }]
      : []
  })
}

/**
 * A cashier's day: totals by method, and cash counted against cash expected
 * (cash taken less cash refunds paid out).
 */
export function dayClose(
  payments: { method: string; amount: number }[],
  countedCash: number,
  cashRefunds = 0,
): {
  byMethod: Record<string, number>
  total: number
  expectedCash: number
  variance: number
  needsNote: boolean
} {
  const byMethod: Record<string, number> = {}
  for (const p of payments)
    byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount
  const expectedCash = (byMethod.Cash ?? 0) - cashRefunds
  const variance = countedCash - expectedCash
  return {
    byMethod,
    total: payments.reduce((n, p) => n + p.amount, 0),
    expectedCash,
    variance,
    needsNote: variance !== 0,
  }
}

export type WaiverRequest = {
  amount: number
  outstanding: number
  requestedBy: string
  approver?: string
}

export function waiverError(w: WaiverRequest): string | null {
  if (w.amount <= 0) return "Enter an amount above zero"
  if (w.amount > w.outstanding)
    return "A waiver can't be more than what is outstanding"
  if (w.approver && w.approver === w.requestedBy)
    return "Someone else must approve a waiver you requested"
  return null
}

/** A payment link works for `validDays` days including the day it was made. */
export function linkStatus(
  link: { createdOn: string; validDays: number; paidOn?: string },
  today: string,
): "Paid" | "Active" | "Expired" {
  if (link.paidOn) return "Paid"
  return today > addDays(link.createdOn, link.validDays) ? "Expired" : "Active"
}

export function challanNumber(seq: number, year: number): string {
  return formatId("CH-{YY}-{SEQ}", {
    prefix: "CH",
    year,
    campus: "",
    seq,
    pad: 5,
  })
}

export type FeeFrequency = "Monthly" | "Term" | "Once"

/** A fee structure's totals; "yearly" counts 12 months, every term and the one-off heads (first year). */
export function structureTotals(
  lines: { amount: number; frequency: FeeFrequency }[],
  termsPerYear: number,
): { monthly: number; perTerm: number; once: number; yearly: number } {
  const sum = (f: FeeFrequency) =>
    lines.filter((l) => l.frequency === f).reduce((n, l) => n + l.amount, 0)
  const monthly = sum("Monthly")
  const perTerm = sum("Term")
  const once = sum("Once")
  return {
    monthly,
    perTerm,
    once,
    yearly: monthly * 12 + perTerm * termsPerYear + once,
  }
}
