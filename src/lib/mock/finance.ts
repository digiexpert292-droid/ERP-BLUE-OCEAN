import {
  batchById,
  courseById,
  courses,
  type Course,
} from "@/lib/mock/academics"
import {
  enrolments,
  students,
  type FeeStatus,
  type Student,
} from "@/lib/mock/people"
import type { Currency } from "@/lib/format"
import {
  buildInstalments,
  daysBetween,
  isoFromLabel,
  paymentMethods,
  planTotal,
  roundMoney,
  toPkr,
  type DiscountKind,
  type ExpenseCategory,
  type FeePlan,
  type PaymentMethod,
  type ReceiptData,
} from "@/lib/finance-rules"
import { TODAY, addDays } from "@/lib/time"

// Finance sample data (plan module 8). Invoices are built from enrolments, so
// student profiles, the student portal and the finance pages all read the same numbers.

export * from "@/lib/finance-rules"

const round = roundMoney

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

// ---------- Fee plans ----------

const lateFeeBy: Record<Currency, number> = { PKR: 2000, SAR: 50, EUR: 15 }

function standardPlan(c: Course): FeePlan {
  return {
    id: `FP-${c.code}-PKR`,
    courseId: c.id,
    name: "Standard (Pakistan)",
    currency: "PKR",
    ...c.fees,
    scheduleId: "4",
    lateFee: lateFeeBy.PKR,
    graceDays: 7,
    active: c.status === "Active",
  }
}

const l7 = courses.find((c) => c.programmeId === "l7-dip")!

export const feePlans: FeePlan[] = [
  ...courses.map(standardPlan),
  {
    id: `FP-${l7.code}-SAR`,
    courseId: l7.id,
    name: "Online (Saudi Arabia)",
    currency: "SAR",
    admission: 500,
    tuition: 8500,
    exam: 700,
    scheduleId: "4",
    lateFee: lateFeeBy.SAR,
    graceDays: 7,
    active: true,
  },
  {
    id: `FP-${l7.code}-EUR`,
    courseId: l7.id,
    name: "Online (Europe)",
    currency: "EUR",
    admission: 150,
    tuition: 2100,
    exam: 180,
    scheduleId: "2",
    lateFee: lateFeeBy.EUR,
    graceDays: 10,
    active: true,
  },
]
export const feePlanById = (id: string) => feePlans.find((p) => p.id === id)
export const plansForCourse = (courseId: string) =>
  feePlans.filter((p) => p.courseId === courseId && p.active)

// ---------- Invoices & instalments ----------

export type InstalmentStatus = "Paid" | "Partial" | "Due" | "Overdue"

export type InvoiceInstalment = {
  seq: number
  label: string
  due: string
  amount: number
  paid: number
  lateFee: number
  status: InstalmentStatus
  remindedOn?: string
}

export type InvoiceStatus =
  "Paid" | "Partial" | "Issued" | "Overdue" | "Cancelled"

export type Invoice = {
  id: string
  studentId: string
  enrolmentId: string
  batchId: string
  feePlanId: string
  currency: Currency
  issued: string
  lines: { label: string; amount: number }[]
  subtotal: number
  discount: number
  lateFees: number
  total: number
  paid: number
  refunded: number
  balance: number
  status: InvoiceStatus
  instalments: InvoiceInstalment[]
}

const instalmentStatus = (
  i: Pick<InvoiceInstalment, "amount" | "paid" | "due">,
): InstalmentStatus =>
  i.paid >= i.amount
    ? "Paid"
    : i.due < TODAY
      ? "Overdue"
      : i.paid > 0
        ? "Partial"
        : "Due"

function makeInvoice(e: (typeof enrolments)[number], index: number): Invoice {
  const s = students.find((x) => x.id === e.studentId)!
  const batch = batchById(e.batchId)
  const course = courseById(batch.courseId)
  const overseas = s.country === "Saudi Arabia"
  const plan = overseas
    ? feePlans.find((p) => p.courseId === course.id && p.currency === "SAR")!
    : feePlans.find((p) => p.courseId === course.id && p.currency === "PKR")!
  const gross = planTotal(plan)
  const pkrGross = planTotal(course.fees)
  const discount = round((e.discount / pkrGross) * gross, plan.currency)
  const net = gross - discount
  // Student records carry a PKR balance; scale it into the plan's currency.
  const paidTarget = Math.min(
    net,
    round(gross - (s.balance / pkrGross) * gross, plan.currency),
  )
  const start = isoFromLabel(batch.start)
  let left = paidTarget
  const instalments = buildInstalments(
    net,
    plan.scheduleId,
    start,
    plan.currency,
  ).map((row, i): InvoiceInstalment => {
    const paid = Math.max(0, Math.min(row.amount, left))
    left -= paid
    const status = instalmentStatus({ ...row, paid })
    const lateFee =
      status === "Overdue" && daysBetween(row.due, TODAY) > plan.graceDays
        ? plan.lateFee
        : 0
    return {
      seq: i + 1,
      label: row.label,
      due: row.due,
      amount: row.amount,
      paid,
      lateFee,
      status,
      remindedOn:
        status === "Overdue"
          ? addDays(TODAY, -((hash(s.id) % 6) + 1))
          : undefined,
    }
  })
  const cancelled = e.status === "Cancelled"
  const lateFees = cancelled
    ? 0
    : instalments.reduce((n, i) => n + i.lateFee, 0)
  const paid = instalments.reduce((n, i) => n + i.paid, 0)
  const total = net + lateFees
  const refunded = cancelled ? round(paid * 0.5, plan.currency) : 0
  return {
    id: `INV-2026-${String(412 - index).padStart(4, "0")}`,
    studentId: s.id,
    enrolmentId: e.id,
    batchId: batch.id,
    feePlanId: plan.id,
    currency: plan.currency,
    issued: start < TODAY ? addDays(start, -7) : TODAY,
    lines: [
      { label: "Admission fee", amount: plan.admission },
      { label: "Tuition fee", amount: plan.tuition },
      { label: "Exam & registration fee", amount: plan.exam },
    ],
    subtotal: gross,
    discount,
    lateFees,
    total,
    paid,
    refunded,
    balance: cancelled ? 0 : total - paid,
    status: cancelled
      ? "Cancelled"
      : paid >= total
        ? "Paid"
        : instalments.some((i) => i.status === "Overdue")
          ? "Overdue"
          : paid > 0
            ? "Partial"
            : "Issued",
    instalments,
  }
}

export const invoices: Invoice[] = enrolments.map(makeInvoice)
export const invoiceById = (id: string) => invoices.find((i) => i.id === id)
export const invoicesForStudent = (studentId: string) =>
  invoices.filter((i) => i.studentId === studentId)

/** Next number in the yearly sequence, shown when a new invoice is created. */
export const nextInvoiceNumber = () =>
  `INV-2026-${String(413).padStart(4, "0")}`

export type FeeSummary = {
  currency: Currency
  total: number
  paid: number
  balance: number
  status: FeeStatus
  nextDue?: InvoiceInstalment
}

/** Fee position for a student, from their live (not cancelled) invoices. */
export function feeSummaryFor(s: Student): FeeSummary {
  const list = invoicesForStudent(s.id).filter((i) => i.status !== "Cancelled")
  const currency = list[0]?.currency ?? "PKR"
  const total = list.reduce((n, i) => n + i.total, 0)
  const paid = list.reduce((n, i) => n + i.paid, 0)
  const balance = list.reduce((n, i) => n + i.balance, 0)
  const open = list
    .flatMap((i) => i.instalments)
    .filter((i) => i.status !== "Paid")
  return {
    currency,
    total,
    paid,
    balance,
    status: !balance
      ? "Paid"
      : open.some((i) => i.status === "Overdue")
        ? "Overdue"
        : "Partial",
    nextDue: open.sort((a, b) => a.due.localeCompare(b.due))[0],
  }
}

// ---------- Payments & receipts ----------

export type Payment = {
  id: string
  receipt: string
  invoiceId: string
  studentId: string
  amount: number
  currency: Currency
  method: PaymentMethod
  reference?: string
  date: string
  recordedBy: string
  /** Instalments this payment was put against. */
  allocations: { label: string; amount: number }[]
}

const cashiers = ["Imran Butt", "Mehwish Akram"]

function makePayments(): Payment[] {
  const rows = invoices.flatMap((inv) =>
    inv.instalments
      .filter((i) => i.paid > 0)
      .map((i) => {
        const h = hash(inv.id + i.seq)
        const early = i.due > TODAY || i.paid < i.amount
        const date = early
          ? addDays(TODAY, -(h % 45))
          : addDays(i.due, -(h % 5))
        const method = (
          inv.currency === "PKR"
            ? paymentMethods[h % 4]!
            : (["Bank transfer", "Online", "Card"] as const)[h % 3]!
        ) as PaymentMethod
        return {
          invoiceId: inv.id,
          studentId: inv.studentId,
          amount: i.paid,
          currency: inv.currency,
          method,
          reference:
            method === "Cash"
              ? undefined
              : method === "Cheque"
                ? `CHQ ${100000 + (h % 899999)}`
                : `TXN${String(h).slice(0, 8)}`,
          date: date < inv.issued ? inv.issued : date,
          recordedBy: method === "Online" ? "Online gateway" : cashiers[h % 2]!,
          allocations: [{ label: i.label, amount: i.paid }],
        }
      }),
  )
  rows.sort((a, b) => a.date.localeCompare(b.date))
  return rows.map((p, i) => ({
    ...p,
    id: `PAY-${String(1001 + i)}`,
    receipt: `RCPT-${p.date.slice(0, 4)}-${String(801 + i).padStart(4, "0")}`,
  }))
}

export const payments: Payment[] = makePayments()
export const paymentById = (id: string) => payments.find((p) => p.id === id)
export const paymentsForInvoice = (invoiceId: string) =>
  payments.filter((p) => p.invoiceId === invoiceId)
export const paymentsForStudent = (studentId: string) =>
  payments.filter((p) => p.studentId === studentId)
export const nextReceiptNumber = () =>
  `RCPT-2026-${String(801 + payments.length).padStart(4, "0")}`

// ---------- Dues ----------

export type DueRow = InvoiceInstalment & {
  key: string
  invoiceId: string
  studentId: string
  currency: Currency
  outstanding: number
  daysOverdue: number
}

export const dues: DueRow[] = invoices
  .filter((i) => i.status !== "Cancelled")
  .flatMap((inv) =>
    inv.instalments
      .filter((i) => i.status !== "Paid")
      .map((i) => ({
        ...i,
        key: `${inv.id}-${i.seq}`,
        invoiceId: inv.id,
        studentId: inv.studentId,
        currency: inv.currency,
        outstanding: i.amount + i.lateFee - i.paid,
        daysOverdue: Math.max(0, daysBetween(i.due, TODAY)),
      })),
  )
  .sort((a, b) => a.due.localeCompare(b.due))

// ---------- Discounts & scholarships ----------

export type ApprovalStatus = "Pending" | "Approved" | "Rejected"
export type Discount = {
  id: string
  invoiceId: string
  studentId: string
  kind: DiscountKind
  percent: number
  amount: number
  currency: Currency
  reason: string
  requestedBy: string
  requested: string
  status: ApprovalStatus
  decidedBy?: string
  decisionNote?: string
}

function makeDiscounts(): Discount[] {
  const approved = invoices
    .filter((i) => i.discount > 0)
    .map((inv, k): Omit<Discount, "id"> => ({
      invoiceId: inv.id,
      studentId: inv.studentId,
      kind: "Merit scholarship",
      percent: 20,
      amount: inv.discount,
      currency: inv.currency,
      reason: "Top 10% in previous qualification",
      requestedBy: "Mehwish Akram",
      requested: addDays(inv.issued, -2),
      status: "Approved",
      decidedBy: "Ayesha Khan",
      decisionNote: k === 0 ? "Result card verified." : undefined,
    }))
  const pick = (n: number) =>
    invoices.filter((i) => i.status !== "Cancelled" && !i.discount)[n]!
  const pending: Omit<Discount, "id">[] = [
    {
      invoiceId: pick(1).id,
      studentId: pick(1).studentId,
      kind: "Need-based",
      percent: 50,
      amount: round(pick(1).subtotal * 0.5, pick(1).currency),
      currency: pick(1).currency,
      reason: "Father's business closed; supporting letter attached",
      requestedBy: "Mehwish Akram",
      requested: addDays(TODAY, -1),
      status: "Pending",
    },
    {
      invoiceId: pick(4).id,
      studentId: pick(4).studentId,
      kind: "Sibling",
      percent: 10,
      amount: round(pick(4).subtotal * 0.1, pick(4).currency),
      currency: pick(4).currency,
      reason: "Brother enrolled in HND Computing",
      requestedBy: "Imran Butt",
      requested: addDays(TODAY, -3),
      status: "Pending",
    },
    {
      invoiceId: pick(7).id,
      studentId: pick(7).studentId,
      kind: "Staff family",
      percent: 25,
      amount: round(pick(7).subtotal * 0.25, pick(7).currency),
      currency: pick(7).currency,
      reason: "Daughter of trainer (staff policy)",
      requestedBy: "Imran Butt",
      requested: addDays(TODAY, -12),
      status: "Rejected",
      decidedBy: "Ayesha Khan",
      decisionNote: "Policy covers children of permanent staff only.",
    },
  ]
  return [...pending, ...approved].map((d, i) => ({
    ...d,
    id: `DSC-${String(301 + i)}`,
  }))
}

export const discounts: Discount[] = makeDiscounts()

// ---------- Refunds ----------

export type RefundStatus = "Pending" | "Approved" | "Rejected" | "Paid"

export type Refund = {
  id: string
  invoiceId: string
  studentId: string
  amount: number
  currency: Currency
  reason: string
  requestedBy: string
  requested: string
  status: RefundStatus
  method?: PaymentMethod
  decidedBy?: string
  paidOn?: string
}

function makeRefunds(): Refund[] {
  const withdrawn = invoices.filter((i) => i.status === "Cancelled")
  const paidUp = invoices.filter((i) => i.status === "Paid")
  const rows: Omit<Refund, "id">[] = [
    ...withdrawn.map((inv): Omit<Refund, "id"> => ({
      invoiceId: inv.id,
      studentId: inv.studentId,
      amount: inv.refunded,
      currency: inv.currency,
      reason: "Withdrew in week 3 — 50% of tuition paid is refundable",
      requestedBy: "Mehwish Akram",
      requested: addDays(TODAY, -9),
      status: "Paid",
      method: "Bank transfer",
      decidedBy: "Ayesha Khan",
      paidOn: addDays(TODAY, -4),
    })),
    {
      invoiceId: paidUp[0]!.id,
      studentId: paidUp[0]!.studentId,
      amount: round(paidUp[0]!.subtotal * 0.05, paidUp[0]!.currency),
      currency: paidUp[0]!.currency,
      reason: "Paid twice by bank transfer (duplicate payment)",
      requestedBy: "Imran Butt",
      requested: addDays(TODAY, -2),
      status: "Pending",
    },
    {
      invoiceId: paidUp[1]!.id,
      studentId: paidUp[1]!.studentId,
      amount: paidUp[1]!.lines[2]!.amount,
      currency: paidUp[1]!.currency,
      reason: "Exam fee paid but exempted from external exam",
      requestedBy: "Imran Butt",
      requested: addDays(TODAY, -6),
      status: "Approved",
      method: "Cash",
      decidedBy: "Ayesha Khan",
    },
    {
      invoiceId: paidUp[2]!.id,
      studentId: paidUp[2]!.studentId,
      amount: paidUp[2]!.lines[0]!.amount,
      currency: paidUp[2]!.currency,
      reason: "Asked for admission fee back after changing pathway",
      requestedBy: "Mehwish Akram",
      requested: addDays(TODAY, -15),
      status: "Rejected",
      decidedBy: "Ayesha Khan",
    },
  ]
  return rows.map((r, i) => ({ ...r, id: `RFD-${String(51 + i)}` }))
}

export const refunds: Refund[] = makeRefunds()

// ---------- Expenses ----------

export type Expense = {
  id: string
  date: string
  category: ExpenseCategory
  description: string
  vendor: string
  amount: number
  currency: Currency
  method: PaymentMethod
  recordedBy: string
  hasReceipt: boolean
}

const monthlyExpenses: [
  ExpenseCategory,
  string,
  string,
  number,
  PaymentMethod,
][] = [
  [
    "Rent & utilities",
    "Campus rent",
    "Al-Rehman Properties",
    150000,
    "Bank transfer",
  ],
  ["Rent & utilities", "Electricity & gas", "GEPCO / SNGPL", 45000, "Online"],
  ["Rent & utilities", "Internet (fibre 100 Mbps)", "Nayatel", 14000, "Online"],
  ["Software & IT", "Zoom & Google Workspace", "Google / Zoom", 38000, "Card"],
  ["Marketing", "Facebook & Instagram ads", "Meta", 35000, "Card"],
  [
    "Office & stationery",
    "Printing & stationery",
    "City Stationers",
    12000,
    "Cash",
  ],
]

const oneOffExpenses: [
  string,
  ExpenseCategory,
  string,
  string,
  number,
  PaymentMethod,
][] = [
  [
    "2026-02-10",
    "Awarding body fees",
    "Pearson registration — Spring 2026 (3 batches)",
    "Pearson Education",
    420000,
    "Bank transfer",
  ],
  [
    "2026-03-18",
    "Teaching materials",
    "Lab PCs RAM upgrade (12 units)",
    "Hafeez Centre",
    96000,
    "Cash",
  ],
  [
    "2026-05-22",
    "Maintenance",
    "AC servicing — all rooms",
    "Cool Tech Services",
    28000,
    "Cash",
  ],
  [
    "2026-06-14",
    "Events",
    "Spring open day",
    "Royal Marquee",
    75000,
    "Bank transfer",
  ],
  [
    "2026-08-05",
    "Marketing",
    "Fall intake billboards (GT Road)",
    "Outdoor Media Co.",
    160000,
    "Cheque",
  ],
  [
    "2026-09-24",
    "Awarding body fees",
    "Pearson registration — Fall 2026 (5 batches)",
    "Pearson Education",
    690000,
    "Bank transfer",
  ],
  [
    "2026-10-08",
    "Awarding body fees",
    "OTHM registration — L7 batch",
    "OTHM Qualifications",
    9500,
    "Card",
  ],
  [
    "2026-10-12",
    "Teaching materials",
    "Projector for Room 4",
    "Dawlance Digital",
    85000,
    "Cheque",
  ],
  [
    "2026-10-21",
    "Events",
    "Graduation hall booking (deposit)",
    "Pearl Continental",
    120000,
    "Bank transfer",
  ],
  [
    "2026-10-26",
    "Maintenance",
    "Plumbing repair, ground floor",
    "Ali Brothers",
    9000,
    "Cash",
  ],
]

function makeExpenses(): Expense[] {
  const rows: Omit<Expense, "id">[] = []
  for (let m = 1; m <= 9; m++) {
    const month = `2026-${String(m + 1).padStart(2, "0")}`
    monthlyExpenses.forEach(
      ([category, description, vendor, amount, method], k) => {
        const day = String(3 + k * 2).padStart(2, "0")
        const date = `${month}-${day}`
        if (date > TODAY) return
        rows.push({
          date,
          category,
          description,
          vendor,
          amount:
            amount +
            ((hash(month + k) % 5) - 2) * (amount > 50000 ? 2000 : 500),
          currency: "PKR",
          method,
          recordedBy: "Imran Butt",
          hasReceipt: hash(date + k) % 7 !== 0,
        })
      },
    )
  }
  oneOffExpenses.forEach(
    ([date, category, description, vendor, amount, method]) =>
      rows.push({
        date,
        category,
        description,
        vendor,
        amount,
        currency: "PKR",
        method,
        recordedBy: "Imran Butt",
        hasReceipt: true,
      }),
  )
  rows.sort((a, b) => b.date.localeCompare(a.date))
  return rows.map((r, i) => ({
    ...r,
    id: `EXP-${String(rows.length - i + 400)}`,
  }))
}

export const expenses: Expense[] = makeExpenses()

// ---------- Report helpers ----------

export const reportMonths = [
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
]

/** Income (payments − refunds paid) and expenses per month, in PKR. */
export function monthlyTotals() {
  return reportMonths.map((month) => {
    const income = payments
      .filter((p) => p.date.startsWith(month))
      .reduce((n, p) => n + toPkr(p.amount, p.currency), 0)
    const refundsPaid = refunds
      .filter((r) => r.status === "Paid" && r.paidOn?.startsWith(month))
      .reduce((n, r) => n + toPkr(r.amount, r.currency), 0)
    const spent = expenses
      .filter((e) => e.date.startsWith(month))
      .reduce((n, e) => n + toPkr(e.amount, e.currency), 0)
    return {
      month,
      label: new Intl.DateTimeFormat("en-US", {
        month: "short",
        timeZone: "UTC",
      }).format(new Date(`${month}-01T00:00:00Z`)),
      income: income - refundsPaid,
      expenses: spent,
      net: income - refundsPaid - spent,
    }
  })
}

export const sumPkr = (rows: { amount: number; currency: Currency }[]) =>
  rows.reduce((n, r) => n + toPkr(r.amount, r.currency), 0)

/** Invoice plus the names a payment form or receipt needs. */
export function invoiceContext(inv: Invoice) {
  const batch = batchById(inv.batchId)
  return {
    invoice: inv,
    student: students.find((s) => s.id === inv.studentId)!.name,
    course: courseById(batch.courseId).name,
    batch: batch.code,
  }
}

const studentName = (id: string) => students.find((s) => s.id === id)!.name

/** Flat rows for the invoices table. */
export const invoiceRows = (list: Invoice[] = invoices) =>
  list.map((inv) => {
    const batch = batchById(inv.batchId)
    return {
      id: inv.id,
      studentId: inv.studentId,
      student: studentName(inv.studentId),
      course: courseById(batch.courseId).name,
      batch: batch.code,
      issued: inv.issued,
      currency: inv.currency,
      total: inv.total,
      paid: inv.paid,
      balance: inv.balance,
      nextDue: inv.instalments.find((i) => i.status !== "Paid")?.due,
      status: inv.status,
    }
  })

/** Flat rows for the payments table, newest first. */
export const paymentRows = (list: Payment[] = payments) =>
  [...list].reverse().map((p) => ({
    id: p.id,
    receipt: p.receipt,
    date: p.date,
    invoiceId: p.invoiceId,
    studentId: p.studentId,
    student: studentName(p.studentId),
    amount: p.amount,
    currency: p.currency,
    method: p.method,
    reference: p.reference,
    recordedBy: p.recordedBy,
  }))

/** Receipt fields for a recorded payment, with the balance left right after it. */
export function receiptDataFor(p: Payment): ReceiptData {
  const inv = invoiceById(p.invoiceId)!
  const batch = batchById(inv.batchId)
  const paidSoFar = payments
    .filter((x) => x.invoiceId === inv.id && x.id <= p.id)
    .reduce((n, x) => n + x.amount, 0)
  return {
    receipt: p.receipt,
    date: p.date,
    studentName: students.find((x) => x.id === p.studentId)!.name,
    studentId: p.studentId,
    course: courseById(batch.courseId).name,
    batch: batch.code,
    invoiceId: inv.id,
    amount: p.amount,
    currency: p.currency,
    method: p.method,
    reference: p.reference,
    allocations: p.allocations,
    balanceAfter: Math.max(0, inv.total - paidSoFar),
    recordedBy: p.recordedBy,
  }
}
