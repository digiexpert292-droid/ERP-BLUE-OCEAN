import "server-only"
import { z } from "zod"
import {
  buildInstalments,
  instalmentStatus,
  invoiceStatus,
  planTotal,
  scheduleById,
  scheduleStart,
  type InstalmentLike,
  type InstalmentStatusLabel,
  type InvoiceStatusLabel,
  type PaymentMethod,
} from "@/lib/finance-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requireFeesDesk } from "./access"
import { reduceInvoice } from "./reduce"
import { policyDiscountsFor } from "./scholarships"
import { nextId } from "@/server/ids/next-id"

// Invoices: made from a fee plan when a student enrols, with instalments
// from the plan's schedule counted from the batch start (or the enrolment
// day for a late joiner). Statuses come from
// the money rules in finance-rules.ts, so a page always shows today's truth;
// `refreshInvoice` writes the totals and statuses back after every money change.
// Permission row: "fees".

/** Used when an invoice has no plan any more. */
const DEFAULT_GRACE_DAYS = 7

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const toInvoiceEnum = {
  Issued: "ISSUED",
  Partial: "PARTIAL",
  Paid: "PAID",
  Overdue: "OVERDUE",
  Cancelled: "CANCELLED",
} as const
const toInstalmentEnum = {
  Due: "DUE",
  Partial: "PARTIAL",
  Paid: "PAID",
  Overdue: "OVERDUE",
  Waived: "WAIVED",
} as const
const methodLabel: Record<string, PaymentMethod> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  ONLINE: "Online",
}
const kindLabel = {
  SIBLING: "Sibling",
  MERIT: "Merit",
  NEED_BASED: "Need-based",
  STAFF: "Staff",
  OTHER: "Other",
} as const
const approvalLabel = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const
const refundLabel = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PAID: "Paid",
} as const

type InstalmentRow = {
  id: string
  seq: number
  label: string
  dueOn: Date
  amount: unknown
  paid: unknown
  lateFee: unknown
  status: string
  remindedAt: Date | null
}

const toLike = (i: InstalmentRow): InstalmentLike => ({
  seq: i.seq,
  label: i.label,
  dueOn: iso(i.dueOn),
  amount: num(i.amount),
  paid: num(i.paid),
  lateFee: num(i.lateFee),
  waived: i.status === "WAIVED",
})

const instalmentSelect = {
  id: true,
  seq: true,
  label: true,
  dueOn: true,
  amount: true,
  paid: true,
  lateFee: true,
  status: true,
  remindedAt: true,
} as const

/** Today's status of an invoice and its instalments, from the money rules. */
function liveStatus(
  inv: { status: string; total: unknown; paid: unknown },
  instalments: InstalmentLike[],
  graceDays: number,
  today: string,
) {
  const status = invoiceStatus(
    {
      total: num(inv.total),
      paid: num(inv.paid),
      cancelled: inv.status === "CANCELLED",
      instalments,
    },
    today,
    graceDays,
  )
  return {
    status,
    instalments: instalments.map((i) => ({
      ...i,
      status: instalmentStatus(i, today, graceDays),
    })),
  }
}

// ---- Creating and refreshing ----

export type NewInvoice = {
  enrolmentId: string
  feePlanId: string
  scheduleId: string
}

/**
 * Makes the invoice for an enrolment inside the caller's transaction:
 * lines from the plan, instalments from the chosen schedule counted from
 * the batch start (or today, for a student joining a running batch) and
 * never due after the batch end, the
 * next invoice number, then the student's standing
 * discounts (sibling policy, scholarships) as approved discounts.
 */
export async function createInvoiceFor(
  tx: TenantTx,
  ctx: Context,
  input: NewInvoice,
): Promise<{ id: string; number: string }> {
  const enrolment = await tx.enrolment.findFirst({
    where: { id: input.enrolmentId },
    select: {
      id: true,
      studentId: true,
      batch: { select: { courseId: true, startDate: true, endDate: true } },
      invoice: { select: { id: true, status: true } },
    },
  })
  if (!enrolment) throw new ActionError("This enrolment no longer exists.")
  const plan = await tx.feePlan.findFirst({
    where: {
      id: input.feePlanId,
      courseId: enrolment.batch.courseId,
      active: true,
    },
    select: {
      id: true,
      currency: true,
      admission: true,
      tuition: true,
      exam: true,
    },
  })
  if (!plan)
    throw new ActionError("Choose a fee plan for this course.", {
      feePlanId: ["Choose a fee plan for this course."],
    })
  if (enrolment.invoice) {
    if (enrolment.invoice.status !== "CANCELLED")
      throw new ActionError("This enrolment already has an invoice.")
    // A re-opened enrolment gets a fresh invoice; the cancelled one stays on record.
    await tx.invoice.update({
      where: { id: enrolment.invoice.id },
      data: { enrolmentId: null },
    })
  }

  const amounts = {
    admission: num(plan.admission),
    tuition: num(plan.tuition),
    exam: num(plan.exam),
  }
  const lines = [
    { label: "Admission", amount: amounts.admission },
    { label: "Tuition", amount: amounts.tuition },
    { label: "Exam & registration", amount: amounts.exam },
  ].filter((l) => l.amount > 0)
  const subtotal = planTotal(amounts)
  const today = campusToday()
  const schedule = buildInstalments(
    subtotal,
    scheduleById(input.scheduleId).id,
    scheduleStart(iso(enrolment.batch.startDate), today),
    plan.currency,
    iso(enrolment.batch.endDate),
  )
  const number = await nextId(tx, ctx.tenantId, "invoice", {
    prefix: "",
    year: Number(today.slice(0, 4)),
  })
  const invoice = await tx.invoice.create({
    data: {
      tenantId: ctx.tenantId,
      number,
      studentId: enrolment.studentId,
      enrolmentId: enrolment.id,
      feePlanId: plan.id,
      currency: plan.currency,
      lines,
      subtotal,
      total: subtotal,
      issuedOn: new Date(today),
      createdById: ctx.viewer?.membershipId ?? null,
      instalments: {
        create: schedule.map((s, n) => ({
          tenantId: ctx.tenantId,
          seq: n + 1,
          label: s.label,
          dueOn: new Date(s.due),
          amount: s.amount,
        })),
      },
    },
    select: { id: true },
  })
  await applyPolicyDiscounts(tx, ctx, invoice.id, enrolment.studentId, subtotal)
  await refreshInvoice(tx, invoice.id)
  return { id: invoice.id, number }
}

const discountKindEnum = {
  Sibling: "SIBLING",
  "Merit scholarship": "MERIT",
  "Need-based": "NEED_BASED",
  "Staff family": "STAFF",
  Other: "OTHER",
} as const

/** Sibling and scholarship discounts, approved on creation; never more than the fee. */
async function applyPolicyDiscounts(
  tx: TenantTx,
  ctx: Context,
  invoiceId: string,
  studentId: string,
  subtotal: number,
) {
  const me = ctx.viewer!.membershipId
  let left = subtotal
  for (const d of await policyDiscountsFor(tx, ctx.tenantId, studentId)) {
    const wanted = d.percent
      ? Math.round((subtotal * d.percent) / 100)
      : (d.amount ?? 0)
    const amount = Math.min(wanted, left)
    if (amount <= 0) continue
    await tx.discount.create({
      data: {
        tenantId: ctx.tenantId,
        invoiceId,
        kind: discountKindEnum[d.kind],
        percent: d.percent,
        amount,
        reason: d.reason,
        status: "APPROVED",
        requestedById: me,
        decidedById: me,
        decidedAt: new Date(),
        decisionNote: "Applied by policy at enrolment",
      },
    })
    await reduceInvoice(tx, invoiceId, amount, false)
    left -= amount
  }
}

/**
 * Writes back an invoice's discount, late fees, total, paid and the
 * statuses of it and its instalments. Every money change calls this.
 */
export async function refreshInvoice(
  tx: TenantTx,
  invoiceId: string,
): Promise<void> {
  const inv = await tx.invoice.findFirstOrThrow({
    where: { id: invoiceId },
    select: {
      status: true,
      subtotal: true,
      feePlan: { select: { graceDays: true } },
      instalments: { orderBy: { seq: "asc" }, select: instalmentSelect },
      discounts: { where: { status: "APPROVED" }, select: { amount: true } },
    },
  })
  const instalments = inv.instalments.map(toLike)
  const discount = inv.discounts.reduce((n, d) => n + num(d.amount), 0)
  const lateFees = instalments.reduce((n, i) => n + i.lateFee, 0)
  const paid = instalments.reduce((n, i) => n + i.paid, 0)
  // Discounts and waivers are taken off the instalments, so they are the truth.
  const total = instalments.reduce((n, i) => n + i.amount + i.lateFee, 0)
  const live = liveStatus(
    { status: inv.status, total, paid },
    instalments,
    inv.feePlan?.graceDays ?? DEFAULT_GRACE_DAYS,
    campusToday(),
  )
  await tx.invoice.update({
    where: { id: invoiceId },
    data: {
      discount,
      lateFees,
      total,
      paid,
      status: toInvoiceEnum[live.status],
    },
  })
  for (const [n, i] of live.instalments.entries()) {
    const status = toInstalmentEnum[i.status]
    if (inv.instalments[n]!.status !== status)
      await tx.instalment.update({
        where: { id: inv.instalments[n]!.id },
        data: { status },
      })
  }
}

// ---- Reading ----

export type InvoiceListRow = {
  id: string
  number: string
  studentId: string
  studentNo: string
  student: string
  course: string
  batch: string
  issued: string
  currency: Currency
  total: number
  paid: number
  balance: number
  nextDue?: string
  status: InvoiceStatusLabel
}

export async function listInvoices(
  ctx: Context,
  filter: { studentId?: string } = {},
): Promise<InvoiceListRow[]> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const rows = await ctx.db.invoice.findMany({
    where: filter.studentId ? { studentId: filter.studentId } : {},
    orderBy: [{ issuedOn: "desc" }, { number: "desc" }],
    select: {
      id: true,
      number: true,
      currency: true,
      issuedOn: true,
      total: true,
      paid: true,
      status: true,
      student: { select: { id: true, studentNo: true, name: true } },
      enrolment: {
        select: {
          batch: { select: { code: true, course: { select: { name: true } } } },
        },
      },
      feePlan: {
        select: { graceDays: true, course: { select: { name: true } } },
      },
      instalments: { orderBy: { seq: "asc" }, select: instalmentSelect },
    },
  })
  return rows.map((r) => {
    const live = liveStatus(
      r,
      r.instalments.map(toLike),
      r.feePlan?.graceDays ?? DEFAULT_GRACE_DAYS,
      today,
    )
    const total = num(r.total)
    const paid = num(r.paid)
    const next = live.instalments.find((i) =>
      ["Due", "Partial", "Overdue"].includes(i.status),
    )
    return {
      id: r.id,
      number: r.number,
      studentId: r.student.id,
      studentNo: r.student.studentNo,
      student: r.student.name,
      course: r.enrolment?.batch.course.name ?? r.feePlan?.course.name ?? "—",
      batch: r.enrolment?.batch.code ?? "—",
      issued: iso(r.issuedOn),
      currency: r.currency,
      total,
      paid,
      balance: live.status === "Cancelled" ? 0 : Math.max(0, total - paid),
      nextDue: live.status === "Cancelled" ? undefined : next?.dueOn,
      status: live.status,
    }
  })
}

export type InvoiceDetail = {
  id: string
  number: string
  status: InvoiceStatusLabel
  currency: Currency
  issued: string
  notes: string | null
  student: {
    id: string
    studentNo: string
    name: string
    address: string
    city: string
    guardian: { name: string; phone: string } | null
  }
  batch: string | null
  course: string | null
  plan: { name: string; lateFee: number; graceDays: number } | null
  lines: { label: string; amount: number }[]
  subtotal: number
  discount: number
  lateFees: number
  /** Written off by approved waivers. */
  waived: number
  total: number
  paid: number
  refunded: number
  balance: number
  instalments: (InstalmentLike & {
    id: string
    status: InstalmentStatusLabel
    remindedOn: string | null
  })[]
  payments: {
    id: string
    receipt: string | null
    date: string
    method: PaymentMethod
    recordedBy: string
    amount: number
    voided: boolean
  }[]
  discounts: {
    id: string
    kind: string
    percent: number | null
    amount: number
    reason: string
    status: string
    requestedBy: string
    decidedBy: string | null
  }[]
  refunds: {
    id: string
    number: string
    amount: number
    reason: string
    status: string
  }[]
}

export async function getInvoice(
  ctx: Context,
  id: string,
): Promise<InvoiceDetail | null> {
  await requireFeesDesk(ctx)
  const inv = await ctx.db.invoice.findFirst({
    where: { id },
    select: {
      id: true,
      number: true,
      status: true,
      currency: true,
      issuedOn: true,
      notes: true,
      lines: true,
      subtotal: true,
      discount: true,
      lateFees: true,
      total: true,
      paid: true,
      student: {
        select: {
          id: true,
          studentNo: true,
          name: true,
          address: true,
          city: true,
          guardians: {
            orderBy: { isPrimary: "desc" },
            take: 1,
            select: { guardian: { select: { name: true, phone: true } } },
          },
        },
      },
      enrolment: {
        select: {
          batch: { select: { code: true, course: { select: { name: true } } } },
        },
      },
      feePlan: {
        select: {
          name: true,
          lateFee: true,
          graceDays: true,
          course: { select: { name: true } },
        },
      },
      instalments: { orderBy: { seq: "asc" }, select: instalmentSelect },
      payments: {
        orderBy: { paidOn: "desc" },
        select: {
          id: true,
          amount: true,
          method: true,
          paidOn: true,
          receipt: { select: { number: true, voidedAt: true } },
          recordedBy: { select: { name: true } },
        },
      },
      discounts: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          percent: true,
          amount: true,
          reason: true,
          status: true,
          requestedBy: { select: { name: true } },
          decidedBy: { select: { name: true } },
        },
      },
      refunds: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          number: true,
          amount: true,
          reason: true,
          status: true,
        },
      },
    },
  })
  if (!inv) return null

  const graceDays = inv.feePlan?.graceDays ?? DEFAULT_GRACE_DAYS
  const live = liveStatus(
    inv,
    inv.instalments.map(toLike),
    graceDays,
    campusToday(),
  )
  const total = num(inv.total)
  const paid = num(inv.paid)
  const guardian = inv.student.guardians[0]?.guardian ?? null
  return {
    id: inv.id,
    number: inv.number,
    status: live.status,
    currency: inv.currency,
    issued: iso(inv.issuedOn),
    notes: inv.notes,
    student: {
      id: inv.student.id,
      studentNo: inv.student.studentNo,
      name: inv.student.name,
      address: inv.student.address,
      city: inv.student.city,
      guardian,
    },
    batch: inv.enrolment?.batch.code ?? null,
    course:
      inv.enrolment?.batch.course.name ?? inv.feePlan?.course.name ?? null,
    plan: inv.feePlan
      ? { name: inv.feePlan.name, lateFee: num(inv.feePlan.lateFee), graceDays }
      : null,
    lines: (inv.lines as { label: string; amount: number }[]).map((l) => ({
      label: l.label,
      amount: num(l.amount),
    })),
    subtotal: num(inv.subtotal),
    discount: num(inv.discount),
    lateFees: num(inv.lateFees),
    waived: Math.max(
      0,
      num(inv.subtotal) - num(inv.discount) + num(inv.lateFees) - total,
    ),
    total,
    paid,
    refunded: inv.refunds
      .filter((r) => r.status === "PAID")
      .reduce((n, r) => n + num(r.amount), 0),
    balance: live.status === "Cancelled" ? 0 : Math.max(0, total - paid),
    instalments: live.instalments.map((i, n) => ({
      ...i,
      id: inv.instalments[n]!.id,
      remindedOn: inv.instalments[n]!.remindedAt
        ? campusToday(inv.instalments[n]!.remindedAt!)
        : null,
    })),
    payments: inv.payments.map((p) => ({
      id: p.id,
      receipt: p.receipt?.number ?? null,
      date: iso(p.paidOn),
      method: methodLabel[p.method] ?? "Cash",
      recordedBy: p.recordedBy.name,
      amount: num(p.amount),
      voided: !!p.receipt?.voidedAt,
    })),
    discounts: inv.discounts.map((d) => ({
      id: d.id,
      kind: kindLabel[d.kind],
      percent: d.percent === null ? null : num(d.percent),
      amount: num(d.amount),
      reason: d.reason,
      status: approvalLabel[d.status],
      requestedBy: d.requestedBy.name,
      decidedBy: d.decidedBy?.name ?? null,
    })),
    refunds: inv.refunds.map((r) => ({
      id: r.id,
      number: r.number,
      amount: num(r.amount),
      reason: r.reason,
      status: refundLabel[r.status],
    })),
  }
}

// ---- Cancelling ----

export const cancelInvoiceSchema = z.object({
  invoiceId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(3, "Say why the invoice is cancelled.")
    .max(255),
})

export function cancelInvoiceFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      input: cancelInvoiceSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "invoice",
        recordId: r.id,
        summary: `Invoice ${r.number} cancelled: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const inv = await tx.invoice.findFirst({
        where: { id: input.invoiceId },
        select: {
          id: true,
          number: true,
          status: true,
          paid: true,
          notes: true,
        },
      })
      if (!inv) throw new ActionError("This invoice no longer exists.")
      if (inv.status === "CANCELLED")
        throw new ActionError("This invoice is already cancelled.")
      if (num(inv.paid) > 0)
        throw new ActionError(
          "Money has been paid on this invoice, so it cannot be cancelled. Refund the payment first.",
        )
      const note = `Cancelled ${campusToday()}: ${input.reason}`
      await tx.invoice.update({
        where: { id: inv.id },
        data: {
          status: "CANCELLED",
          notes: inv.notes ? `${inv.notes}\n${note}` : note,
        },
      })
      return { id: inv.id, number: inv.number }
    },
    raw,
  )
}
