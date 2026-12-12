import "server-only"
import {
  instalmentStatus,
  invoiceStatus,
  toPkr,
  type InstalmentLike,
  type InstalmentStatusLabel,
  type InvoiceStatusLabel,
  type PaymentMethod,
  type ReceiptData,
} from "@/lib/finance-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  accessLevel,
  requirePermission,
} from "@/server/guards/guards"
import { requireFeesDesk } from "./access"
import { listDues, type DueRow } from "./dues"
import { listPayments, loadReceipt, type PaymentListRow } from "./payments"

// Fee numbers for the screens outside Finance: a student's fees (profile,
// student and parent portals), fee status on lists, and the money figures on
// dashboards. Totals across currencies are in PKR at the fixed rates.
// "Own" access (students, parents) is worked out from the signed-in person.

const DEFAULT_GRACE_DAYS = 7
const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

/** Paid, still running, behind, or nothing billed yet. */
export type FeeStatus = "Paid" | "Partial" | "Due" | "Overdue" | "No fees"

const methodLabel: Record<string, PaymentMethod> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
}

// ---- Who may see which student's fees ----

/**
 * The students whose fees the viewer may see: `null` for fee staff (every
 * student), the student themself, or a parent's children with portal access.
 */
export async function feeScope(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "fees", "view")
  if ((await accessLevel(ctx, "fees")) !== "own") return null
  const { role, membershipId: userId } = ctx.viewer!
  const where =
    role === "student"
      ? { userId }
      : role === "parent"
        ? { guardians: { some: { portalAccess: true, guardian: { userId } } } }
        : null
  if (!where) return []
  const rows = await ctx.db.student.findMany({ where, select: { id: true } })
  return rows.map((r) => r.id)
}

// ---- One student's fees ----

type InvoiceRow = {
  id: string
  number: string
  status: string
  currency: Currency
  total: unknown
  paid: unknown
  discount: unknown
  feePlan: { graceDays: number } | null
  instalments: {
    seq: number
    label: string
    dueOn: Date
    amount: unknown
    paid: unknown
    lateFee: unknown
    status: string
  }[]
}

const invoiceSelect = {
  id: true,
  number: true,
  status: true,
  currency: true,
  total: true,
  paid: true,
  discount: true,
  feePlan: { select: { graceDays: true } },
  instalments: {
    orderBy: { seq: "asc" as const },
    select: {
      seq: true,
      label: true,
      dueOn: true,
      amount: true,
      paid: true,
      lateFee: true,
      status: true,
    },
  },
} as const

type LiveInvoice = {
  id: string
  number: string
  status: InvoiceStatusLabel
  currency: Currency
  total: number
  paid: number
  balance: number
  discount: number
  instalments: (InstalmentLike & { status: InstalmentStatusLabel })[]
}

function live(inv: InvoiceRow, today: string): LiveInvoice {
  const grace = inv.feePlan?.graceDays ?? DEFAULT_GRACE_DAYS
  const instalments = inv.instalments.map((i) => ({
    seq: i.seq,
    label: i.label,
    dueOn: iso(i.dueOn),
    amount: num(i.amount),
    paid: num(i.paid),
    lateFee: num(i.lateFee),
    waived: i.status === "WAIVED",
  }))
  const total = num(inv.total)
  const paid = num(inv.paid)
  const status = invoiceStatus(
    { total, paid, cancelled: inv.status === "CANCELLED", instalments },
    today,
    grace,
  )
  return {
    id: inv.id,
    number: inv.number,
    status,
    currency: inv.currency,
    total,
    paid,
    balance: status === "Cancelled" ? 0 : Math.max(0, total - paid),
    discount: num(inv.discount),
    instalments: instalments.map((i) => ({
      ...i,
      status: instalmentStatus(i, today, grace),
    })),
  }
}

/** One status for a set of live invoices. */
function statusOf(invoices: LiveInvoice[]): FeeStatus {
  const open = invoices.filter((i) => i.status !== "Cancelled")
  if (!open.length) return "No fees"
  if (open.some((i) => i.status === "Overdue")) return "Overdue"
  if (open.every((i) => i.status === "Paid")) return "Paid"
  return open.some((i) => i.paid > 0) ? "Partial" : "Due"
}

/** Totals in the invoices' currency, or in PKR when they differ. */
function sumUp(invoices: LiveInvoice[]) {
  const open = invoices.filter((i) => i.status !== "Cancelled")
  const currencies = new Set(open.map((i) => i.currency))
  const currency: Currency = currencies.size === 1 ? [...currencies][0]! : "PKR"
  const value = (n: number, c: Currency) => (currency === c ? n : toPkr(n, c))
  return {
    currency,
    total: open.reduce((n, i) => n + value(i.total, i.currency), 0),
    paid: open.reduce((n, i) => n + value(i.paid, i.currency), 0),
    balance: open.reduce((n, i) => n + value(i.balance, i.currency), 0),
  }
}

export type StudentFees = {
  studentId: string
  currency: Currency
  total: number
  paid: number
  balance: number
  status: FeeStatus
  nextDue: {
    label: string
    dueOn: string
    amount: number
    currency: Currency
  } | null
  invoices: LiveInvoice[]
  receipts: {
    paymentId: string
    date: string
    method: PaymentMethod
    amount: number
    currency: Currency
    voided: boolean
    data: ReceiptData | null
  }[]
}

/** A student's invoices, instalments and receipts, if the viewer may see them. */
export async function studentFees(
  ctx: Context,
  studentId: string,
): Promise<StudentFees> {
  const scope = await feeScope(ctx)
  if (scope && !scope.includes(studentId)) throw new AccessError("FORBIDDEN")
  const today = campusToday()
  const [invoices, payments] = await Promise.all([
    ctx.db.invoice.findMany({
      where: { studentId },
      orderBy: [{ issuedOn: "desc" }, { number: "desc" }],
      select: invoiceSelect,
    }),
    ctx.db.payment.findMany({
      where: { invoice: { studentId } },
      orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        paidOn: true,
        method: true,
        amount: true,
        currency: true,
        receipt: { select: { voidedAt: true } },
      },
    }),
  ])
  const list = invoices.map((i) => live(i, today))
  const next = list
    .filter((i) => i.status !== "Cancelled")
    .flatMap((i) =>
      i.instalments
        .filter((x) => !["Paid", "Waived"].includes(x.status))
        .map((x) => ({
          label: x.label,
          dueOn: x.dueOn,
          amount: x.amount + x.lateFee - x.paid,
          currency: i.currency,
        })),
    )
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))[0]
  const receipts = await Promise.all(
    payments.map(async (p) => ({
      paymentId: p.id,
      date: iso(p.paidOn),
      method: methodLabel[p.method] ?? "Cash",
      amount: num(p.amount),
      currency: p.currency,
      voided: !!p.receipt?.voidedAt,
      data: (await loadReceipt(ctx.db, p.id))?.data ?? null,
    })),
  )
  return {
    studentId,
    ...sumUp(list),
    status: statusOf(list),
    nextDue: next ?? null,
    invoices: list,
    receipts,
  }
}

/** The fees of every student the viewer may see as "own": a student's own, a parent's children. */
export async function ownStudentFees(
  ctx: Context,
): Promise<(StudentFees & { name: string; studentNo: string })[]> {
  const scope = await feeScope(ctx)
  if (!scope) return []
  const students = await ctx.db.student.findMany({
    where: { id: { in: scope } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, studentNo: true },
  })
  return Promise.all(
    students.map(async (s) => ({
      ...(await studentFees(ctx, s.id)),
      name: s.name,
      studentNo: s.studentNo,
    })),
  )
}

// ---- Status on lists ----

export type FeeSummary = {
  status: FeeStatus
  balance: number
  currency: Currency
}

/** Fee status per student, for lists (students, a batch). Staff only. */
export async function feeSummaries(
  ctx: Context,
  studentIds?: string[],
): Promise<Map<string, FeeSummary>> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const rows = await ctx.db.invoice.findMany({
    where: studentIds ? { studentId: { in: studentIds } } : {},
    select: { studentId: true, ...invoiceSelect },
  })
  const byStudent = new Map<string, LiveInvoice[]>()
  for (const r of rows) {
    const list = byStudent.get(r.studentId) ?? []
    list.push(live(r, today))
    byStudent.set(r.studentId, list)
  }
  return new Map(
    [...byStudent].map(([id, list]) => {
      const { balance, currency } = sumUp(list)
      return [id, { status: statusOf(list), balance, currency }]
    }),
  )
}

// ---- Money on dashboards ----

export type FinanceOverview = {
  /** PKR collected in the month, voided receipts left out. */
  collected: number
  collectedLastMonth: number
  /** PKR still owed on live invoices. */
  outstanding: number
  overdue: { amount: number; instalments: number }
  pending: {
    discounts: number
    waivers: number
    refunds: number
    refundsToPay: number
  }
  recentPayments: PaymentListRow[]
}

const monthBefore = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`
}

/** Collections, dues and waiting approvals for a month ("YYYY-MM"), in PKR. */
export async function financeOverview(
  ctx: Context,
  month: string,
): Promise<FinanceOverview> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const last = monthBefore(month)
  const from = new Date(`${last}-01`)
  const [
    payments,
    invoices,
    discounts,
    waivers,
    refunds,
    refundsToPay,
    recent,
  ] = await Promise.all([
    ctx.db.payment.findMany({
      where: { paidOn: { gte: from }, receipt: { voidedAt: null } },
      select: { paidOn: true, amount: true, currency: true },
    }),
    ctx.db.invoice.findMany({
      where: { status: { not: "CANCELLED" } },
      select: invoiceSelect,
    }),
    ctx.db.discount.count({ where: { status: "PENDING" } }),
    ctx.db.feeWaiver.count({
      where: { status: "PENDING", invoiceId: { not: null } },
    }),
    ctx.db.refund.count({ where: { status: "PENDING" } }),
    ctx.db.refund.count({ where: { status: "APPROVED" } }),
    listPayments(ctx),
  ])
  const inMonth = (m: string) =>
    payments
      .filter((p) => iso(p.paidOn).startsWith(m))
      .reduce((n, p) => n + toPkr(num(p.amount), p.currency), 0)
  let outstanding = 0
  let overdueAmount = 0
  let overdueCount = 0
  for (const inv of invoices.map((i) => live(i, today))) {
    outstanding += toPkr(inv.balance, inv.currency)
    for (const i of inv.instalments)
      if (i.status === "Overdue") {
        overdueCount += 1
        overdueAmount += toPkr(i.amount + i.lateFee - i.paid, inv.currency)
      }
  }
  return {
    collected: inMonth(month),
    collectedLastMonth: inMonth(last),
    outstanding,
    overdue: { amount: overdueAmount, instalments: overdueCount },
    pending: { discounts, waivers, refunds, refundsToPay },
    recentPayments: recent.slice(0, 6),
  }
}

export type DashboardMoney = {
  collected: number
  /** Percent change on last month, one decimal; null with nothing last month. */
  change: number | null
  outstanding: number
  overdue: number
  overdueStudents: number
  overdueList: DueRow[]
  recentPayments: PaymentListRow[]
}

/** The fee figures on the owner and accounts dashboards (PKR). */
export async function dashboardMoney(ctx: Context): Promise<DashboardMoney> {
  const [f, overdue] = await Promise.all([
    financeOverview(ctx, campusToday().slice(0, 7)),
    listDues(ctx, { status: "Overdue" }),
  ])
  return {
    collected: f.collected,
    change: f.collectedLastMonth
      ? Math.round(
          ((f.collected - f.collectedLastMonth) / f.collectedLastMonth) * 1000,
        ) / 10
      : null,
    outstanding: f.outstanding,
    overdue: f.overdue.amount,
    overdueStudents: new Set(overdue.map((d) => d.studentId)).size,
    overdueList: overdue.slice(0, 6),
    recentPayments: f.recentPayments.slice(0, 5),
  }
}
