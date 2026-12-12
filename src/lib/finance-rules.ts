import type { Currency } from "@/lib/format"
import { addDays } from "@/lib/time"

// Pure finance rules and option lists, safe to import in client components
// (no sample data). The mock data module re-exports everything here.

const monthIndex: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
}

/** "21 Sep 2026" → "2026-09-21". */
export function isoFromLabel(label: string): string {
  const [d, m, y] = label.split(" ") as [string, string, string]
  return `${y}-${String(monthIndex[m]! + 1).padStart(2, "0")}-${d.padStart(2, "0")}`
}

export function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.toISOString().slice(0, 10)
}

/** Days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
}

/** Demo exchange rates for totals across currencies; set in Settings later. */
export const fxToPkr: Record<Currency, number> = { PKR: 1, SAR: 74, EUR: 300 }
export const toPkr = (amount: number, currency: Currency) =>
  amount * fxToPkr[currency]

/** Rounds instalments: PKR to the nearest 1,000, other currencies to 10. */
export const roundMoney = (n: number, currency: Currency) =>
  currency === "PKR" ? Math.round(n / 1000) * 1000 : Math.round(n / 10) * 10

export type ScheduleStep = {
  label: string
  share: number
  monthsAfterStart: number
}

export const paymentSchedules: {
  id: string
  label: string
  steps: ScheduleStep[]
}[] = [
  {
    id: "4",
    label: "4 instalments",
    steps: [
      { label: "Admission & 1st instalment", share: 0.3, monthsAfterStart: 0 },
      { label: "Instalment 2", share: 0.25, monthsAfterStart: 3 },
      { label: "Instalment 3", share: 0.25, monthsAfterStart: 6 },
      { label: "Instalment 4", share: 0.2, monthsAfterStart: 9 },
    ],
  },
  {
    id: "2",
    label: "2 instalments",
    steps: [
      { label: "Admission & 1st instalment", share: 0.6, monthsAfterStart: 0 },
      { label: "Instalment 2", share: 0.4, monthsAfterStart: 5 },
    ],
  },
  {
    id: "1",
    label: "Full payment",
    steps: [{ label: "Full fee", share: 1, monthsAfterStart: 0 }],
  },
]
export const scheduleById = (id: string) =>
  paymentSchedules.find((s) => s.id === id) ?? paymentSchedules[0]!

export type FeePlan = {
  id: string
  courseId: string
  name: string
  currency: Currency
  admission: number
  tuition: number
  exam: number
  scheduleId: string
  lateFee: number
  graceDays: number
  active: boolean
}

export const planTotal = (p: Pick<FeePlan, "admission" | "tuition" | "exam">) =>
  p.admission + p.tuition + p.exam

/**
 * The day an enrolment's instalments are counted from: the batch start, or
 * the enrolment day for a student who joins after the batch has started, so
 * a late joiner's first instalment is due on the day they enrol, not overdue.
 * Dates are "YYYY-MM-DD".
 */
export const scheduleStart = (batchStart: string, enrolledOn: string) =>
  enrolledOn > batchStart ? enrolledOn : batchStart

/**
 * Instalment amounts and due dates for a net total; rounding goes on the last
 * one. With `end` (the batch end), no instalment falls due after the course is
 * over: a later due date moves back to the end date.
 */
export function buildInstalments(
  net: number,
  scheduleId: string,
  start: string,
  currency: Currency,
  end?: string,
) {
  const steps = scheduleById(scheduleId).steps
  const cap = (due: string) => (end && end >= start && due > end ? end : due)
  const rows = steps.map((s) => ({
    label: s.label,
    due: cap(addMonths(start, s.monthsAfterStart)),
    amount: roundMoney(net * s.share, currency),
  }))
  rows[rows.length - 1]!.amount += net - rows.reduce((n, r) => n + r.amount, 0)
  return rows
}

export type PaymentMethod =
  "Cash" | "Bank transfer" | "Card" | "Cheque" | "Online"
export const paymentMethods: PaymentMethod[] = [
  "Cash",
  "Bank transfer",
  "Card",
  "Cheque",
  "Online",
]

// ---- Invoices and instalments (shared by the server and the screens) ----

export type InstalmentLike = {
  seq: number
  label: string
  /** ISO due date. */
  dueOn: string
  amount: number
  paid: number
  /** Late fee already charged on this instalment. */
  lateFee: number
  waived: boolean
}

export type InvoiceLike = {
  total: number
  paid: number
  cancelled: boolean
  instalments: InstalmentLike[]
}

export type InstalmentStatusLabel =
  "Paid" | "Partial" | "Due" | "Overdue" | "Waived"
export type InvoiceStatusLabel =
  "Issued" | "Partial" | "Paid" | "Overdue" | "Cancelled"

/** What is still owed on an instalment, charged late fee included. */
const owedOn = (i: Pick<InstalmentLike, "amount" | "lateFee" | "paid">) =>
  i.amount + i.lateFee - i.paid

/** Unpaid after its due date plus the grace days. */
const pastGrace = (
  i: Pick<InstalmentLike, "dueOn">,
  today: string,
  graceDays: number,
) => today > addDays(i.dueOn, graceDays)

export function instalmentStatus(
  i: InstalmentLike,
  today: string,
  graceDays: number,
): InstalmentStatusLabel {
  if (i.waived) return "Waived"
  if (owedOn(i) <= 0) return "Paid"
  if (pastGrace(i, today, graceDays)) return "Overdue"
  return i.paid > 0 ? "Partial" : "Due"
}

/** The plan's late fee when an unpaid instalment is past grace and none is charged yet. */
export function lateFeeDue(
  i: InstalmentLike,
  today: string,
  plan: { lateFee: number; graceDays: number },
): number {
  if (i.waived || i.lateFee > 0 || i.paid >= i.amount) return 0
  return pastGrace(i, today, plan.graceDays) ? plan.lateFee : 0
}

/** Precedence: Cancelled, Paid, Overdue, Partial, Issued. */
export function invoiceStatus(
  inv: InvoiceLike,
  today: string,
  graceDays: number,
): InvoiceStatusLabel {
  if (inv.cancelled) return "Cancelled"
  const open = inv.instalments.filter((i) => !i.waived && owedOn(i) > 0)
  if (!open.length) return "Paid"
  if (open.some((i) => pastGrace(i, today, graceDays))) return "Overdue"
  return inv.paid > 0 ? "Partial" : "Issued"
}

/** Spreads a payment over unpaid instalments, oldest due first. */
export function allocate(
  inv: {
    instalments: (Pick<
      InstalmentLike,
      "label" | "amount" | "paid" | "lateFee"
    > & {
      waived?: boolean
    })[]
  },
  amount: number,
) {
  let left = amount
  const rows: { label: string; amount: number; clears: boolean }[] = []
  for (const i of inv.instalments) {
    const owed = owedOn(i)
    if (i.waived || owed <= 0 || left <= 0) continue
    const take = Math.min(owed, left)
    rows.push({ label: i.label, amount: take, clears: take >= owed })
    left -= take
  }
  return { rows, unallocated: left }
}

/**
 * New amounts after taking `amount` off the unpaid part of the instalments,
 * from the last one backwards (a discount after part-payment). An instalment
 * never drops below what is already paid. Returns only the changed ones.
 */
export function spreadReduction(
  instalments: InstalmentLike[],
  amount: number,
): { seq: number; amount: number }[] {
  const open = instalments.filter((i) => !i.waived)
  const unpaid = open.reduce((n, i) => n + Math.max(0, i.amount - i.paid), 0)
  if (amount > unpaid)
    throw new Error("The reduction is more than the unpaid fee.")
  let left = amount
  const changed: { seq: number; amount: number }[] = []
  for (const i of [...open].sort((a, b) => b.seq - a.seq)) {
    if (left <= 0) break
    const take = Math.min(left, Math.max(0, i.amount - i.paid))
    if (!take) continue
    changed.push({ seq: i.seq, amount: i.amount - take })
    left -= take
  }
  return changed.sort((a, b) => a.seq - b.seq)
}

export type DiscountKind =
  "Sibling" | "Merit scholarship" | "Need-based" | "Staff family" | "Other"
export const discountKinds: DiscountKind[] = [
  "Sibling",
  "Merit scholarship",
  "Need-based",
  "Staff family",
  "Other",
]

export const expenseCategories = [
  "Rent & utilities",
  "Awarding body fees",
  "Marketing",
  "Software & IT",
  "Teaching materials",
  "Maintenance",
  "Events",
  "Office & stationery",
] as const
export type ExpenseCategory = (typeof expenseCategories)[number]

export type ReceiptData = {
  receipt: string
  date: string
  studentName: string
  studentId: string
  course: string
  batch: string
  invoiceId: string
  amount: number
  currency: Currency
  method: PaymentMethod
  reference?: string
  allocations: { label: string; amount: number }[]
  balanceAfter: number
  recordedBy: string
}
