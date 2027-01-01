import "server-only"
import { z } from "zod"
import {
  allocate,
  paymentMethods,
  type PaymentMethod,
  type ReceiptData,
} from "@/lib/finance-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requireFeesDesk } from "./access"
import { nextId } from "@/server/ids/next-id"
import {
  postFeePayment,
  reverseFeePayment,
} from "@/server/modules/accounting/postings"
import { checkMoneyDate } from "./cash-day"
import { refreshInvoice } from "./invoices"

// Payments: money received against an invoice. It is spread over unpaid
// instalments oldest first, gets a numbered receipt, and makes the
// enrolment Active on its first payment. A voided receipt takes its money
// back off the instalments. Permission row: "fees".

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const methodEnum = {
  Cash: "CASH",
  "Bank transfer": "BANK_TRANSFER",
  Card: "CARD",
  Cheque: "CHEQUE",
  Online: "ONLINE",
} as const satisfies Record<PaymentMethod, string>
const methodLabel = Object.fromEntries(
  Object.entries(methodEnum).map(([label, value]) => [value, label]),
) as Record<(typeof methodEnum)[PaymentMethod], PaymentMethod>

/** What is still owed on an invoice (never below zero). */
const balanceOf = (i: { total: unknown; paid: unknown }) =>
  Math.max(0, num(i.total) - num(i.paid))

// ---- Invoices that can take a payment ----

export type PayableInvoice = {
  id: string
  number: string
  student: string
  studentNo: string
  course: string
  batch: string
  currency: Currency
  balance: number
  instalments: {
    label: string
    amount: number
    paid: number
    lateFee: number
    waived: boolean
  }[]
}

/** Open invoices with something owed, for the Record payment dialog. */
export async function payableInvoices(
  ctx: Context,
  filter: { invoiceId?: string } = {},
): Promise<PayableInvoice[]> {
  await requireFeesDesk(ctx)
  const rows = await ctx.db.invoice.findMany({
    where: {
      status: { not: "CANCELLED" },
      ...(filter.invoiceId ? { id: filter.invoiceId } : {}),
    },
    orderBy: [{ issuedOn: "desc" }, { number: "desc" }],
    select: {
      id: true,
      number: true,
      currency: true,
      total: true,
      paid: true,
      student: { select: { name: true, studentNo: true } },
      enrolment: {
        select: {
          batch: { select: { code: true, course: { select: { name: true } } } },
        },
      },
      instalments: {
        orderBy: { seq: "asc" },
        select: {
          label: true,
          amount: true,
          paid: true,
          lateFee: true,
          status: true,
        },
      },
    },
  })
  return rows
    .filter((r) => balanceOf(r) > 0)
    .map((r) => ({
      id: r.id,
      number: r.number,
      student: r.student.name,
      studentNo: r.student.studentNo,
      course: r.enrolment?.batch.course.name ?? "—",
      batch: r.enrolment?.batch.code ?? "—",
      currency: r.currency,
      balance: balanceOf(r),
      instalments: r.instalments.map((i) => ({
        label: i.label,
        amount: num(i.amount),
        paid: num(i.paid),
        lateFee: num(i.lateFee),
        waived: i.status === "WAIVED",
      })),
    }))
}

// ---- Recording a payment ----

export const paymentSchema = z.object({
  invoiceId: z.string().min(1, "Choose an invoice."),
  amount: z.coerce
    .number()
    .int("Use a whole amount.")
    .positive("Enter the amount received."),
  method: z.enum(paymentMethods as [PaymentMethod, ...PaymentMethod[]]),
  reference: z.string().trim().max(80).default(""),
  paidOn: z.iso.date("Enter the date received."),
})

/**
 * Keeps the enrolment's status in step with whether any receipt stands, and
 * the student's with it: the first payment makes an enrolled student active;
 * voiding it sends them back to enrolled unless another enrolment is active.
 */
async function syncEnrolment(tx: TenantTx, invoiceId: string) {
  const inv = await tx.invoice.findFirstOrThrow({
    where: { id: invoiceId },
    select: {
      enrolment: {
        select: {
          id: true,
          status: true,
          student: { select: { id: true, status: true } },
        },
      },
      _count: {
        select: { payments: { where: { receipt: { voidedAt: null } } } },
      },
    },
  })
  const e = inv.enrolment
  if (!e || e.status === "COMPLETED" || e.status === "CANCELLED") return
  const status = inv._count.payments > 0 ? "ACTIVE" : "PENDING_PAYMENT"
  if (e.status !== status)
    await tx.enrolment.update({ where: { id: e.id }, data: { status } })

  const student = e.student
  if (status === "ACTIVE" && student.status === "ENROLLED")
    await tx.student.update({
      where: { id: student.id },
      data: { status: "ACTIVE" },
    })
  if (status === "PENDING_PAYMENT" && student.status === "ACTIVE") {
    const stillActive = await tx.enrolment.count({
      where: { studentId: student.id, status: "ACTIVE" },
    })
    if (!stillActive)
      await tx.student.update({
        where: { id: student.id },
        data: { status: "ENROLLED" },
      })
  }
}

export function recordPaymentFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ paymentId: string; receipt: string }>> {
  return runAction(
    ctx,
    {
      input: paymentSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType: "payment",
        recordId: r.paymentId,
        summary: `Payment ${r.receipt}: ${input.amount} by ${input.method}`,
      }),
    },
    ({ tx }, input) => recordPaymentTx(tx, ctx, input),
    raw,
  )
}

/**
 * Records a payment inside the caller's transaction (the Record payment
 * action, a challan marked paid): spread oldest first, receipt numbered,
 * invoice and enrolment brought up to date.
 */
export async function recordPaymentTx(
  tx: TenantTx,
  ctx: Context,
  input: z.infer<typeof paymentSchema>,
): Promise<{ paymentId: string; receipt: string }> {
  await checkMoneyDate(
    tx,
    ctx,
    input,
    "The date received cannot be in the future.",
  )
  if (input.method !== "Cash" && !input.reference)
    throw new ActionError("Enter the reference for this payment.", {
      reference: ["Enter the cheque number or transaction ID."],
    })
  // Adding to `paid` first locks the invoice row, so two cashiers paying
  // the same invoice at once are handled one after the other.
  const inv = await tx.invoice
    .update({
      where: { id: input.invoiceId },
      data: { paid: { increment: input.amount } },
      select: {
        id: true,
        currency: true,
        status: true,
        total: true,
        paid: true,
        instalments: {
          orderBy: { seq: "asc" },
          select: {
            id: true,
            label: true,
            amount: true,
            paid: true,
            lateFee: true,
            status: true,
          },
        },
      },
    })
    .catch(() => null)
  if (!inv) throw new ActionError("This invoice no longer exists.")
  if (inv.status === "CANCELLED")
    throw new ActionError("This invoice is cancelled.")
  if (num(inv.paid) > num(inv.total))
    throw new ActionError(
      "The amount is more than the balance. Record a refund for overpayments.",
      {
        amount: ["More than the balance."],
      },
    )

  const instalments = inv.instalments.map((i) => ({
    id: i.id,
    label: i.label,
    amount: num(i.amount),
    paid: num(i.paid),
    lateFee: num(i.lateFee),
    waived: i.status === "WAIVED",
  }))
  const { rows, unallocated } = allocate({ instalments }, input.amount)
  if (unallocated > 0)
    throw new ActionError("The amount is more than the unpaid instalments.", {
      amount: ["More than the balance."],
    })

  const payment = await tx.payment.create({
    data: {
      tenantId: ctx.tenantId,
      invoiceId: inv.id,
      amount: input.amount,
      currency: inv.currency,
      method: methodEnum[input.method],
      reference: input.reference || null,
      paidOn: new Date(input.paidOn),
      recordedById: ctx.viewer!.membershipId,
    },
    select: { id: true },
  })
  // `allocate` keeps instalment order, so rows line up with open instalments by label.
  for (const row of rows) {
    const target = instalments.find((i) => i.label === row.label)!
    await tx.paymentAllocation.create({
      data: {
        tenantId: ctx.tenantId,
        paymentId: payment.id,
        instalmentId: target.id,
        amount: row.amount,
      },
    })
    await tx.instalment.update({
      where: { id: target.id },
      data: { paid: { increment: row.amount } },
    })
  }
  const number = await nextId(tx, ctx.tenantId, "receipt", {
    prefix: "",
    year: Number(input.paidOn.slice(0, 4)),
  })
  await tx.receipt.create({
    data: { tenantId: ctx.tenantId, number, paymentId: payment.id },
  })
  await refreshInvoice(tx, inv.id)
  await syncEnrolment(tx, inv.id)
  await postFeePayment(tx, ctx, payment.id)
  return { paymentId: payment.id, receipt: number }
}

// ---- Voiding a receipt ----

export const voidReceiptSchema = z.object({
  paymentId: z.string().min(1),
  reason: z.string().trim().min(3, "Say why the receipt is voided.").max(255),
})

export function voidReceiptFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ paymentId: string; receipt: string }>> {
  return runAction(
    ctx,
    {
      input: voidReceiptSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "payment",
        recordId: r.paymentId,
        summary: `Receipt ${r.receipt} voided: ${input.reason}`,
      }),
    },
    async ({ tx }, input) => {
      const target = await tx.payment.findFirst({
        where: { id: input.paymentId },
        select: { invoiceId: true },
      })
      if (!target) throw new ActionError("This receipt no longer exists.")
      // Locks the invoice, so a refund paid out meanwhile is seen here.
      const inv = await tx.invoice.update({
        where: { id: target.invoiceId },
        data: { paid: { increment: 0 } },
        select: { paid: true },
      })
      const payment = await tx.payment.findFirst({
        where: { id: input.paymentId },
        select: {
          id: true,
          invoiceId: true,
          amount: true,
          paidOn: true,
          receipt: { select: { id: true, number: true, voidedAt: true } },
          allocations: { select: { instalmentId: true, amount: true } },
        },
      })
      if (!payment?.receipt)
        throw new ActionError("This receipt no longer exists.")
      if (payment.receipt.voidedAt)
        throw new ActionError("This receipt is already voided.")
      if (num(payment.amount) > num(inv.paid))
        throw new ActionError(
          "Money from this receipt was already refunded, so it can't be voided.",
        )
      // Off the instalments it paid; what a refund already took from those
      // comes off the latest other paid ones.
      const rows = await tx.instalment.findMany({
        where: { invoiceId: payment.invoiceId },
        orderBy: { seq: "desc" },
        select: { id: true, paid: true },
      })
      const paid = new Map(rows.map((i) => [i.id, num(i.paid)]))
      let left = 0
      const takeOff = async (id: string, wanted: number) => {
        const take = Math.min(wanted, paid.get(id) ?? 0)
        if (take > 0) {
          paid.set(id, paid.get(id)! - take)
          await tx.instalment.update({
            where: { id },
            data: { paid: { decrement: take } },
          })
        }
        return wanted - take
      }
      for (const a of payment.allocations)
        left += await takeOff(a.instalmentId, num(a.amount))
      for (const i of rows) if (left > 0) left = await takeOff(i.id, left)
      await tx.paymentAllocation.deleteMany({
        where: { paymentId: payment.id },
      })
      await tx.receipt.update({
        where: { id: payment.receipt.id },
        data: { voidedAt: new Date() },
      })
      await refreshInvoice(tx, payment.invoiceId)
      await syncEnrolment(tx, payment.invoiceId)
      // Cash taken after a day close is dated tomorrow; its reversal can't be earlier.
      const today = campusToday()
      const paidOn = iso(payment.paidOn)
      await reverseFeePayment(
        tx,
        ctx,
        payment.id,
        paidOn > today ? paidOn : today,
      )
      return { paymentId: payment.id, receipt: payment.receipt.number }
    },
    raw,
  )
}

// ---- Reading ----

export type PaymentListRow = {
  id: string
  receipt: string
  date: string
  invoiceId: string
  invoiceNumber: string
  studentId: string
  studentNo: string
  student: string
  amount: number
  currency: Currency
  method: PaymentMethod
  reference?: string
  recordedBy: string
  voided: boolean
}

export async function listPayments(
  ctx: Context,
  filter: { invoiceId?: string; studentId?: string } = {},
): Promise<PaymentListRow[]> {
  await requireFeesDesk(ctx)
  const rows = await ctx.db.payment.findMany({
    where: {
      ...(filter.invoiceId ? { invoiceId: filter.invoiceId } : {}),
      ...(filter.studentId ? { invoice: { studentId: filter.studentId } } : {}),
    },
    orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      amount: true,
      currency: true,
      method: true,
      reference: true,
      paidOn: true,
      receipt: { select: { number: true, voidedAt: true } },
      recordedBy: { select: { name: true } },
      invoice: {
        select: {
          id: true,
          number: true,
          student: { select: { id: true, studentNo: true, name: true } },
        },
      },
    },
  })
  return rows.map((p) => ({
    id: p.id,
    receipt: p.receipt?.number ?? "—",
    date: iso(p.paidOn),
    invoiceId: p.invoice.id,
    invoiceNumber: p.invoice.number,
    studentId: p.invoice.student.id,
    studentNo: p.invoice.student.studentNo,
    student: p.invoice.student.name,
    amount: num(p.amount),
    currency: p.currency,
    method: methodLabel[p.method],
    reference: p.reference ?? undefined,
    recordedBy: p.recordedBy.name,
    voided: !!p.receipt?.voidedAt,
  }))
}

export type ReceiptDetail = {
  paymentId: string
  invoiceId: string
  invoiceNumber: string
  voidedOn: string | null
  data: ReceiptData
}

/** A payment's printable receipt; the balance is as it stood right after it. */
export async function getReceipt(
  ctx: Context,
  paymentId: string,
): Promise<ReceiptDetail | null> {
  await requireFeesDesk(ctx)
  return loadReceipt(ctx.db, paymentId)
}

/**
 * A payment's receipt without an access check; callers check first (the
 * fee office above, a student's or parent's own fees in stats.ts).
 */
export async function loadReceipt(
  db: TenantDb,
  paymentId: string,
): Promise<ReceiptDetail | null> {
  const p = await db.payment.findFirst({
    where: { id: paymentId },
    select: {
      id: true,
      amount: true,
      currency: true,
      method: true,
      reference: true,
      paidOn: true,
      createdAt: true,
      receipt: { select: { number: true, voidedAt: true } },
      recordedBy: { select: { name: true } },
      allocations: {
        select: {
          amount: true,
          instalment: { select: { seq: true, label: true } },
        },
      },
      invoice: {
        select: {
          id: true,
          number: true,
          total: true,
          student: { select: { studentNo: true, name: true } },
          enrolment: {
            select: {
              batch: {
                select: { code: true, course: { select: { name: true } } },
              },
            },
          },
          payments: {
            where: { receipt: { voidedAt: null } },
            select: { amount: true, createdAt: true },
          },
        },
      },
    },
  })
  if (!p?.receipt) return null
  const paidUpTo = p.invoice.payments
    .filter((x) => x.createdAt <= p.createdAt)
    .reduce((n, x) => n + num(x.amount), 0)
  return {
    paymentId: p.id,
    invoiceId: p.invoice.id,
    invoiceNumber: p.invoice.number,
    voidedOn: p.receipt.voidedAt ? campusToday(p.receipt.voidedAt) : null,
    data: {
      receipt: p.receipt.number,
      date: iso(p.paidOn),
      studentName: p.invoice.student.name,
      studentId: p.invoice.student.studentNo,
      course: p.invoice.enrolment?.batch.course.name ?? "—",
      batch: p.invoice.enrolment?.batch.code ?? "—",
      invoiceId: p.invoice.number,
      amount: num(p.amount),
      currency: p.currency,
      method: methodLabel[p.method],
      reference: p.reference ?? undefined,
      allocations: p.allocations
        .sort((a, b) => a.instalment.seq - b.instalment.seq)
        .map((a) => ({ label: a.instalment.label, amount: num(a.amount) })),
      balanceAfter: Math.max(0, num(p.invoice.total) - paidUpTo),
      recordedBy: p.recordedBy.name,
    },
  }
}
