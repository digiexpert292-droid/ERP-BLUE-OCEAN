import type { Currency } from "@/lib/format"
import type { Invoice } from "@/lib/mock/finance"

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

/** Instalment amounts and due dates for a net total; rounding goes on the last one. */
export function buildInstalments(
  net: number,
  scheduleId: string,
  start: string,
  currency: Currency,
) {
  const steps = scheduleById(scheduleId).steps
  const rows = steps.map((s) => ({
    label: s.label,
    due: addMonths(start, s.monthsAfterStart),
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

/** Spreads a payment over unpaid instalments, oldest due first. */
export function allocate(inv: Invoice, amount: number) {
  let left = amount
  const rows: { label: string; amount: number; clears: boolean }[] = []
  for (const i of inv.instalments) {
    const owed = i.amount + i.lateFee - i.paid
    if (owed <= 0 || left <= 0) continue
    const take = Math.min(owed, left)
    rows.push({ label: i.label, amount: take, clears: take >= owed })
    left -= take
  }
  return { rows, unallocated: left }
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
