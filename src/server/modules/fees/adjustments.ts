import "server-only"
import { z } from "zod"
import {
  discountKinds,
  paymentMethods,
  type DiscountKind,
  type PaymentMethod,
} from "@/lib/finance-rules"
import { waiverError } from "@/lib/fees-rules"
import type { Currency } from "@/lib/format"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { nextId } from "@/server/ids/next-id"
import { requireFeesDesk } from "./access"
import { postRefund } from "@/server/modules/accounting/postings"
import { refreshInvoice } from "./invoices"
import { checkMoneyDate } from "./cash-day"
import { instalmentsOf, reduceInvoice } from "./reduce"

// Discounts, waivers and refunds change what a student owes or gets back, so
// each one is asked for, then approved by someone else (the four-eyes rule).
// An approved discount or waiver comes off the unpaid instalments; a paid
// refund takes money back off the paid ones. Permission row: "fees" —
// anyone with fees access may ask, deciding needs full access.

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

const kindEnum = {
  Sibling: "SIBLING",
  "Merit scholarship": "MERIT",
  "Need-based": "NEED_BASED",
  "Staff family": "STAFF",
  Other: "OTHER",
} as const satisfies Record<DiscountKind, string>
const kindLabel = Object.fromEntries(
  Object.entries(kindEnum).map(([label, value]) => [value, label]),
) as Record<(typeof kindEnum)[DiscountKind], DiscountKind>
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
const approvalLabel = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const
const refundLabel = { ...approvalLabel, PAID: "Paid" } as const

export type ApprovalLabel = (typeof approvalLabel)[keyof typeof approvalLabel]
export type RefundLabel = (typeof refundLabel)[keyof typeof refundLabel]

const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

const me = (ctx: Context) => ctx.viewer!.membershipId

/** What a discount can still take off: the unpaid fee, without late fees. */
const unpaidFee = (
  instalments: { amount: unknown; paid: unknown; status: string }[],
) =>
  instalments
    .filter((i) => i.status !== "WAIVED")
    .reduce((n, i) => n + Math.max(0, num(i.amount) - num(i.paid)), 0)

/** Refunds that still count against what was paid (not rejected). */
const liveRefund = { status: { not: "REJECTED" as const } }

async function openInvoice(tx: TenantTx, invoiceId: string) {
  const inv = await tx.invoice.findFirst({
    where: { id: invoiceId },
    select: {
      id: true,
      number: true,
      status: true,
      subtotal: true,
      total: true,
      paid: true,
      refunds: { where: liveRefund, select: { amount: true } },
      instalments: { select: { amount: true, paid: true, status: true } },
    },
  })
  if (!inv) throw fieldError("invoiceId", "Choose an invoice.")
  if (inv.status === "CANCELLED")
    throw fieldError("invoiceId", "This invoice is cancelled.")
  return inv
}

// ---- Invoices the request dialogs offer ----

export type AdjustableInvoice = {
  id: string
  number: string
  student: string
  studentNo: string
  currency: Currency
  subtotal: number
  balance: number
  /** Unpaid fee a discount can still take off (late fees left out). */
  unpaidFee: number
  /** Paid, less refunds already asked for. */
  refundable: number
}

export async function adjustableInvoices(
  ctx: Context,
  filter: { invoiceId?: string } = {},
): Promise<AdjustableInvoice[]> {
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
      subtotal: true,
      total: true,
      paid: true,
      student: { select: { name: true, studentNo: true } },
      refunds: { where: liveRefund, select: { amount: true } },
      instalments: { select: { amount: true, paid: true, status: true } },
    },
  })
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    student: r.student.name,
    studentNo: r.student.studentNo,
    currency: r.currency,
    subtotal: num(r.subtotal),
    balance: Math.max(0, num(r.total) - num(r.paid)),
    unpaidFee: unpaidFee(r.instalments),
    refundable: Math.max(
      0,
      num(r.paid) - r.refunds.reduce((n, x) => n + num(x.amount), 0),
    ),
  }))
}

// ---- Asking ----

const ask = (recordType: string) => ({
  module: "fees" as const,
  permission: { module: "fees" as const, level: "view" as const },
  recordType,
})
const reason = z
  .string()
  .trim()
  .min(5, "Give a reason of a few words.")
  .max(255)

export const discountSchema = z.object({
  invoiceId: z.string().min(1, "Choose an invoice."),
  kind: z.enum(discountKinds as [DiscountKind, ...DiscountKind[]]),
  percent: z.coerce
    .number()
    .int()
    .min(1, "Enter a percent from 1 to 100.")
    .max(100),
  reason,
})

export function requestDiscountFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; amount: number }>> {
  const { recordType, ...opts } = ask("discount")
  return runAction(
    ctx,
    {
      ...opts,
      input: discountSchema,
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType,
        recordId: r.id,
        summary: `Discount asked: ${input.percent}% ${input.kind} (${r.amount})`,
      }),
    },
    async ({ tx }, input) => {
      await requireFeesDesk(ctx)
      const inv = await openInvoice(tx, input.invoiceId)
      const amount = Math.round((num(inv.subtotal) * input.percent) / 100)
      const unpaid = unpaidFee(inv.instalments)
      if (amount > unpaid)
        throw fieldError(
          "percent",
          unpaid
            ? "This discount is more than the unpaid fee."
            : "This invoice has no unpaid fee left to discount.",
        )
      const d = await tx.discount.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: inv.id,
          kind: kindEnum[input.kind],
          percent: input.percent,
          amount,
          reason: input.reason,
          requestedById: me(ctx),
        },
        select: { id: true },
      })
      return { id: d.id, amount }
    },
    raw,
  )
}

export const waiverSchema = z.object({
  invoiceId: z.string().min(1, "Choose an invoice."),
  amount: z.coerce
    .number()
    .int("Use a whole amount.")
    .positive("Enter an amount above zero."),
  reason,
})

export function requestWaiverFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const { recordType, ...opts } = ask("waiver")
  return runAction(
    ctx,
    {
      ...opts,
      input: waiverSchema,
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType,
        recordId: r.id,
        summary: `Waiver asked: ${input.amount}`,
      }),
    },
    async ({ tx }, input) => {
      await requireFeesDesk(ctx)
      const inv = await openInvoice(tx, input.invoiceId)
      const problem = waiverError({
        amount: input.amount,
        outstanding: Math.max(0, num(inv.total) - num(inv.paid)),
        requestedBy: me(ctx),
      })
      if (problem) throw fieldError("amount", `${problem}.`)
      return tx.feeWaiver.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: inv.id,
          amount: input.amount,
          reason: input.reason,
          requestedBy: me(ctx),
        },
        select: { id: true },
      })
    },
    raw,
  )
}

export const refundSchema = z.object({
  invoiceId: z.string().min(1, "Choose an invoice."),
  amount: z.coerce
    .number()
    .int("Use a whole amount.")
    .positive("Enter an amount above zero."),
  method: z.enum(paymentMethods as [PaymentMethod, ...PaymentMethod[]]),
  reason,
})

export function requestRefundFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  const { recordType, ...opts } = ask("refund")
  return runAction(
    ctx,
    {
      ...opts,
      input: refundSchema,
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType,
        recordId: r.id,
        summary: `Refund ${r.number} asked: ${input.amount}`,
      }),
    },
    async ({ tx }, input) => {
      await requireFeesDesk(ctx)
      const inv = await openInvoice(tx, input.invoiceId)
      const asked = inv.refunds.reduce((n, r) => n + num(r.amount), 0)
      if (input.amount > num(inv.paid) - asked)
        throw fieldError("amount", "A refund can't be more than what was paid.")
      const number = await nextId(tx, ctx.tenantId, "refund", {
        prefix: "",
        year: Number(campusToday().slice(0, 4)),
      })
      const r = await tx.refund.create({
        data: {
          tenantId: ctx.tenantId,
          number,
          invoiceId: inv.id,
          amount: input.amount,
          reason: input.reason,
          method: methodEnum[input.method],
          requestedById: me(ctx),
        },
        select: { id: true },
      })
      return { id: r.id, number }
    },
    raw,
  )
}

// ---- Deciding (four-eyes) ----

export const decideSchema = z
  .object({
    kind: z.enum(["discount", "waiver", "refund"]),
    id: z.string().min(1),
    approve: z.boolean(),
    note: z.string().trim().max(255).default(""),
  })
  .refine((v) => v.approve || v.note.length >= 5, {
    message: "Say why it is rejected.",
    path: ["note"],
  })

const notYours = (requestedBy: string, ctx: Context, what: string) => {
  if (requestedBy === me(ctx))
    throw new ActionError(`Someone else must approve a ${what} you asked for.`)
}

export function decideFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; status: string }>> {
  return runAction(
    ctx,
    {
      input: decideSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: input.kind,
        recordId: r.id,
        summary: `${input.kind[0]!.toUpperCase()}${input.kind.slice(1)} ${r.status.toLowerCase()}${input.note ? `: ${input.note}` : ""}`,
      }),
    },
    async ({ tx }, input) => {
      const status = input.approve ? "APPROVED" : "REJECTED"
      const decided = { decidedAt: new Date() }

      if (input.kind === "discount") {
        const d = await tx.discount.findFirst({
          where: { id: input.id, status: "PENDING" },
          select: {
            id: true,
            invoiceId: true,
            amount: true,
            requestedById: true,
          },
        })
        if (!d) throw new ActionError("This request is already decided.")
        notYours(d.requestedById, ctx, "discount")
        if (input.approve)
          await reduceInvoice(tx, d.invoiceId, num(d.amount), false)
        await tx.discount.update({
          where: { id: d.id },
          data: {
            status,
            decidedById: me(ctx),
            decisionNote: input.note || null,
            ...decided,
          },
        })
        await refreshInvoice(tx, d.invoiceId)
        return { id: d.id, status: approvalLabel[status] }
      }

      if (input.kind === "waiver") {
        const w = await tx.feeWaiver.findFirst({
          where: { id: input.id, status: "PENDING" },
          select: {
            id: true,
            invoiceId: true,
            amount: true,
            requestedBy: true,
          },
        })
        if (!w?.invoiceId)
          throw new ActionError("This request is already decided.")
        notYours(w.requestedBy, ctx, "waiver")
        if (input.approve)
          await reduceInvoice(tx, w.invoiceId, num(w.amount), true)
        await tx.feeWaiver.update({
          where: { id: w.id },
          data: { status, approverId: me(ctx), ...decided },
        })
        await refreshInvoice(tx, w.invoiceId)
        return { id: w.id, status: approvalLabel[status] }
      }

      const r = await tx.refund.findFirst({
        where: { id: input.id, status: "PENDING" },
        select: { id: true, requestedById: true },
      })
      if (!r) throw new ActionError("This request is already decided.")
      notYours(r.requestedById, ctx, "refund")
      await tx.refund.update({
        where: { id: r.id },
        data: { status, decidedById: me(ctx), ...decided },
      })
      return { id: r.id, status: refundLabel[status] }
    },
    raw,
  )
}

// ---- Paying out a refund ----

export const refundPaidSchema = z.object({
  refundId: z.string().min(1),
  method: z.enum(paymentMethods as [PaymentMethod, ...PaymentMethod[]]),
  paidOn: z.iso.date("Enter the date paid."),
})

export function markRefundPaidFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      input: refundPaidSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "refund",
        recordId: r.id,
        summary: `Refund ${r.number} paid by ${input.method}`,
      }),
    },
    async ({ tx }, input) => {
      await checkMoneyDate(
        tx,
        ctx,
        input,
        "The date paid cannot be in the future.",
      )
      const r = await tx.refund.findFirst({
        where: { id: input.refundId },
        select: {
          id: true,
          number: true,
          status: true,
          amount: true,
          invoiceId: true,
        },
      })
      if (!r) throw new ActionError("This refund no longer exists.")
      if (r.status !== "APPROVED")
        throw new ActionError("Only an approved refund can be paid out.")
      // Locks the invoice, so a receipt voided meanwhile is seen here.
      await tx.invoice.update({
        where: { id: r.invoiceId },
        data: { paid: { increment: 0 } },
        select: { id: true },
      })
      // The money goes back off the latest paid instalments first.
      let left = num(r.amount)
      const rows = await instalmentsOf(tx, r.invoiceId)
      for (const i of [...rows].reverse()) {
        const take = Math.min(left, num(i.paid))
        if (take <= 0) continue
        await tx.instalment.update({
          where: { id: i.id },
          data: { paid: { decrement: take } },
        })
        left -= take
        if (left <= 0) break
      }
      if (left > 0)
        throw new ActionError(
          "The refund is more than what is now paid on the invoice.",
        )
      await tx.refund.update({
        where: { id: r.id },
        data: {
          status: "PAID",
          method: methodEnum[input.method],
          paidOn: new Date(input.paidOn),
        },
      })
      await refreshInvoice(tx, r.invoiceId)
      await postRefund(tx, ctx, r.id)
      return { id: r.id, number: r.number }
    },
    raw,
  )
}

// ---- Lists ----

type Person = { id: string; name: string }
async function names(
  ctx: Context,
  ids: (string | null)[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))]
  if (!wanted.length) return new Map()
  const users: Person[] = await ctx.db.user.findMany({
    where: { id: { in: wanted } },
    select: { id: true, name: true },
  })
  return new Map(users.map((u) => [u.id, u.name]))
}

type InvoiceRef = {
  invoiceId: string
  invoiceNumber: string
  studentId: string
  studentNo: string
  student: string
  currency: Currency
}
const invoiceRefSelect = {
  id: true,
  number: true,
  currency: true,
  student: { select: { id: true, studentNo: true, name: true } },
} as const
const toRef = (i: {
  id: string
  number: string
  currency: Currency
  student: { id: string; studentNo: string; name: string }
}): InvoiceRef => ({
  invoiceId: i.id,
  invoiceNumber: i.number,
  studentId: i.student.id,
  studentNo: i.student.studentNo,
  student: i.student.name,
  currency: i.currency,
})

export type DiscountRow = InvoiceRef & {
  id: string
  kind: DiscountKind
  percent: number | null
  amount: number
  reason: string
  status: ApprovalLabel
  requestedBy: string
  requested: string
  /** The viewer asked for it, so cannot decide it. */
  mine: boolean
  decidedBy: string | null
  decisionNote: string | null
}

export async function listDiscounts(ctx: Context): Promise<DiscountRow[]> {
  await requireFeesDesk(ctx)
  const rows = await ctx.db.discount.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      kind: true,
      percent: true,
      amount: true,
      reason: true,
      status: true,
      decisionNote: true,
      createdAt: true,
      requestedById: true,
      requestedBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      invoice: { select: invoiceRefSelect },
    },
  })
  return rows.map((d) => ({
    ...toRef(d.invoice),
    id: d.id,
    kind: kindLabel[d.kind],
    percent: d.percent === null ? null : num(d.percent),
    amount: num(d.amount),
    reason: d.reason,
    status: approvalLabel[d.status],
    requestedBy: d.requestedBy.name,
    requested: campusToday(d.createdAt),
    mine: d.requestedById === ctx.viewer?.membershipId,
    decidedBy: d.decidedBy?.name ?? null,
    decisionNote: d.decisionNote,
  }))
}

export type RefundRow = InvoiceRef & {
  id: string
  number: string
  amount: number
  reason: string
  method: PaymentMethod | null
  status: RefundLabel
  requestedBy: string
  requested: string
  mine: boolean
  decidedBy: string | null
  paidOn: string | null
}

export async function listRefunds(ctx: Context): Promise<RefundRow[]> {
  await requireFeesDesk(ctx)
  const rows = await ctx.db.refund.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      amount: true,
      reason: true,
      method: true,
      status: true,
      paidOn: true,
      createdAt: true,
      requestedById: true,
      requestedBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      invoice: { select: invoiceRefSelect },
    },
  })
  return rows.map((r) => ({
    ...toRef(r.invoice),
    id: r.id,
    number: r.number,
    amount: num(r.amount),
    reason: r.reason,
    method: r.method ? methodLabel[r.method] : null,
    status: refundLabel[r.status],
    requestedBy: r.requestedBy.name,
    requested: campusToday(r.createdAt),
    mine: r.requestedById === ctx.viewer?.membershipId,
    decidedBy: r.decidedBy?.name ?? null,
    paidOn: r.paidOn ? iso(r.paidOn) : null,
  }))
}

export type WaiverRow = InvoiceRef & {
  id: string
  amount: number
  outstanding: number
  reason: string
  status: ApprovalLabel
  requestedBy: string
  mine: boolean
  decidedBy: string | null
}

export async function listWaivers(ctx: Context): Promise<WaiverRow[]> {
  await requireFeesDesk(ctx)
  const rows = await ctx.db.feeWaiver.findMany({
    where: { invoiceId: { not: null } },
    orderBy: [{ status: "asc" }, { id: "desc" }],
    select: {
      id: true,
      invoiceId: true,
      amount: true,
      reason: true,
      status: true,
      requestedBy: true,
      approverId: true,
    },
  })
  const [who, invoices] = await Promise.all([
    names(
      ctx,
      rows.flatMap((w) => [w.requestedBy, w.approverId]),
    ),
    ctx.db.invoice.findMany({
      where: { id: { in: rows.map((w) => w.invoiceId!) } },
      select: { ...invoiceRefSelect, total: true, paid: true },
    }),
  ])
  const byId = new Map(invoices.map((i) => [i.id, i]))
  return rows.flatMap((w) => {
    const inv = byId.get(w.invoiceId!)
    if (!inv) return []
    return [
      {
        ...toRef(inv),
        id: w.id,
        amount: num(w.amount),
        outstanding: Math.max(0, num(inv.total) - num(inv.paid)),
        reason: w.reason,
        status: approvalLabel[w.status],
        requestedBy: who.get(w.requestedBy) ?? "—",
        mine: w.requestedBy === ctx.viewer?.membershipId,
        decidedBy: w.approverId ? (who.get(w.approverId) ?? "—") : null,
      },
    ]
  })
}
