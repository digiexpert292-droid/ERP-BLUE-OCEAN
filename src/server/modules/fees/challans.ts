import "server-only"
import { z } from "zod"
import { lateFeeDue } from "@/lib/finance-rules"
import {
  challanAmount,
  reconcile,
  type ReconcileStatus,
} from "@/lib/fees-rules"
import type { Currency } from "@/lib/format"
import { addDays, campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { nextId } from "@/server/ids/next-id"
import { requireFeesDesk } from "./access"
import { refreshInvoice } from "./invoices"
import { recordPaymentTx } from "./payments"

// Bank challans: a printed voucher for one instalment that the parent pays
// at the bank. Marking it paid (by hand or from the bank file) records a
// bank-transfer payment with a receipt. A challan is valid for the plan's
// grace days; after that it expires and a new one is issued.
// Permission row: "fees".

const DEFAULT_GRACE_DAYS = 7
const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

export type ChallanStatusLabel = "Unpaid" | "Paid" | "Expired" | "Cancelled"

export type ChallanRow = {
  id: string
  number: string
  invoiceId: string | null
  invoiceNumber: string | null
  studentId: string
  studentNo: string
  studentName: string
  /** The batch, printed as the class. */
  classLabel: string
  /** What it collects, e.g. "Instalment 2". */
  period: string
  lines: { head: string; amount: number }[]
  currency: Currency
  amount: number
  lateFee: number
  dueOn: string
  validUntil: string
  status: ChallanStatusLabel
  paidOn: string | null
  bankRef: string | null
}

const statusOf = (
  c: { status: string; validUntil: Date },
  today: string,
): ChallanStatusLabel =>
  c.status === "PAID"
    ? "Paid"
    : c.status === "CANCELLED"
      ? "Cancelled"
      : c.status === "EXPIRED" || iso(c.validUntil) < today
        ? "Expired"
        : "Unpaid"

export async function listChallans(ctx: Context): Promise<ChallanRow[]> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const rows = await ctx.db.challan.findMany({
    orderBy: [{ dueOn: "desc" }, { number: "desc" }],
    select: {
      id: true,
      number: true,
      studentId: true,
      period: true,
      lines: true,
      amount: true,
      lateFee: true,
      dueOn: true,
      validUntil: true,
      status: true,
      paidOn: true,
      bankRef: true,
      invoice: {
        select: {
          id: true,
          number: true,
          currency: true,
          enrolment: { select: { batch: { select: { code: true } } } },
        },
      },
    },
  })
  const students = await ctx.db.student.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.studentId))] } },
    select: { id: true, studentNo: true, name: true },
  })
  const byId = new Map(students.map((s) => [s.id, s]))
  return rows.map((c) => {
    const s = byId.get(c.studentId)
    return {
      id: c.id,
      number: c.number,
      invoiceId: c.invoice?.id ?? null,
      invoiceNumber: c.invoice?.number ?? null,
      studentId: c.studentId,
      studentNo: s?.studentNo ?? "—",
      studentName: s?.name ?? "—",
      classLabel: c.invoice?.enrolment?.batch.code ?? "—",
      period: c.period,
      lines: (c.lines as { head: string; amount: number }[]).map((l) => ({
        head: l.head,
        amount: num(l.amount),
      })),
      currency: c.invoice?.currency ?? "PKR",
      amount: num(c.amount),
      lateFee: num(c.lateFee),
      dueOn: iso(c.dueOn),
      validUntil: iso(c.validUntil),
      status: statusOf(c, today),
      paidOn: c.paidOn ? iso(c.paidOn) : null,
      bankRef: c.bankRef,
    }
  })
}

// ---- Issuing ----

export type ChallanCandidate = {
  invoiceId: string
  instalmentSeq: number
  label: string
}

/** Open instalments with no valid unpaid challan: what "Issue challan" offers. */
export async function challanCandidates(
  ctx: Context,
): Promise<ChallanCandidate[]> {
  await requireFeesDesk(ctx)
  const today = new Date(campusToday())
  const rows = await ctx.db.instalment.findMany({
    where: {
      status: { notIn: ["PAID", "WAIVED"] },
      invoice: { status: { not: "CANCELLED" } },
      challans: { none: { status: "UNPAID", validUntil: { gte: today } } },
    },
    orderBy: [{ dueOn: "asc" }, { seq: "asc" }],
    select: {
      seq: true,
      label: true,
      dueOn: true,
      invoice: {
        select: { id: true, number: true, student: { select: { name: true } } },
      },
    },
  })
  return rows.map((i) => ({
    invoiceId: i.invoice.id,
    instalmentSeq: i.seq,
    label: `${i.invoice.student.name} · ${i.invoice.number} · ${i.label} (due ${iso(i.dueOn)})`,
  }))
}

export const issueSchema = z.object({
  invoiceId: z.string().min(1, "Choose an instalment."),
  instalmentSeq: z.coerce.number().int().positive(),
})

export function issueChallanFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return runAction(
    ctx,
    {
      input: issueSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (_input, r) => ({
        action: "create",
        module: "fees",
        recordType: "challan",
        recordId: r.id,
        summary: `Challan ${r.number} issued`,
      }),
    },
    async ({ tx }, input) => {
      const today = campusToday()
      const inst = await tx.instalment.findFirst({
        where: {
          invoiceId: input.invoiceId,
          seq: input.instalmentSeq,
          invoice: { status: { not: "CANCELLED" } },
        },
        select: {
          id: true,
          seq: true,
          label: true,
          dueOn: true,
          amount: true,
          paid: true,
          lateFee: true,
          status: true,
          invoice: {
            select: {
              id: true,
              studentId: true,
              feePlan: { select: { lateFee: true, graceDays: true } },
            },
          },
        },
      })
      if (!inst) throw new ActionError("This instalment no longer exists.")
      const open = await tx.challan.count({
        where: {
          instalmentId: inst.id,
          status: "UNPAID",
          validUntil: { gte: new Date(today) },
        },
      })
      if (open)
        throw new ActionError("This instalment already has an unpaid challan.")

      const plan = inst.invoice.feePlan
        ? {
            lateFee: num(inst.invoice.feePlan.lateFee),
            graceDays: inst.invoice.feePlan.graceDays,
          }
        : { lateFee: 0, graceDays: DEFAULT_GRACE_DAYS }
      const like = {
        seq: inst.seq,
        label: inst.label,
        dueOn: iso(inst.dueOn),
        amount: num(inst.amount),
        paid: num(inst.paid),
        lateFee: num(inst.lateFee),
        waived: inst.status === "WAIVED",
      }
      if (like.amount + like.lateFee - like.paid <= 0)
        throw new ActionError("This instalment is already paid.")
      // A late fee the rules say is due now is charged first, so the bank collects it.
      const late = lateFeeDue(like, today, plan)
      if (late > 0) {
        await tx.instalment.update({
          where: { id: inst.id },
          data: { lateFee: late },
        })
        await refreshInvoice(tx, inst.invoice.id)
        like.lateFee = late
      }
      const balance = like.amount + like.lateFee - like.paid
      // What is unpaid goes to the fee first, then the late fee.
      const feeLeft = Math.max(0, like.amount - like.paid)
      const lines = [
        { head: inst.label, amount: feeLeft },
        { head: "Late fee", amount: balance - feeLeft },
      ].filter((l) => l.amount > 0)
      const number = await nextId(tx, ctx.tenantId, "challan", {
        prefix: "",
        year: Number(today.slice(0, 4)),
      })
      // Valid for the grace days from the due date, or from today when issued late.
      const from = like.dueOn > today ? like.dueOn : today
      return tx.challan.create({
        data: {
          tenantId: ctx.tenantId,
          number,
          studentId: inst.invoice.studentId,
          invoiceId: inst.invoice.id,
          instalmentId: inst.id,
          period: inst.label,
          lines,
          amount: balance,
          lateFee: 0,
          dueOn: inst.dueOn,
          validUntil: new Date(addDays(from, plan.graceDays)),
        },
        select: { id: true, number: true },
      })
    },
    raw,
  )
}

// ---- Paying ----

/** Marks one challan paid: a bank-transfer payment with a receipt for its amount. */
async function payChallan(
  tx: TenantTx,
  ctx: Context,
  challanId: string,
  paidOn: string,
  bankRef: string,
): Promise<{ number: string; receipt: string }> {
  const c = await tx.challan.findFirst({
    where: { id: challanId },
    select: {
      id: true,
      number: true,
      status: true,
      invoiceId: true,
      amount: true,
      lateFee: true,
      dueOn: true,
      validUntil: true,
    },
  })
  if (!c) throw new ActionError("This challan no longer exists.")
  if (c.status !== "UNPAID")
    throw new ActionError(`Challan ${c.number} is not open.`)
  if (!c.invoiceId)
    throw new ActionError(`Challan ${c.number} is not linked to an invoice.`)
  const due = challanAmount(
    {
      amount: num(c.amount),
      lateFee: num(c.lateFee),
      dueOn: iso(c.dueOn),
      validUntil: iso(c.validUntil),
    },
    paidOn,
  )
  if (due.expired)
    throw new ActionError(
      `Challan ${c.number} had expired on that date. Issue a new one.`,
    )
  const payment = await recordPaymentTx(tx, ctx, {
    invoiceId: c.invoiceId,
    amount: due.payable,
    method: "Bank transfer",
    reference: bankRef,
    paidOn,
  })
  await tx.challan.update({
    where: { id: c.id },
    data: { status: "PAID", paidOn: new Date(paidOn), bankRef },
  })
  return { number: c.number, receipt: payment.receipt }
}

export const challanPaidSchema = z.object({
  challanId: z.string().min(1),
  paidOn: z.iso.date("Enter the date paid."),
  bankRef: z.string().trim().min(3, "Enter the bank reference.").max(60),
})

export function markChallanPaidFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ number: string; receipt: string }>> {
  return runAction(
    ctx,
    {
      input: challanPaidSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "challan",
        recordId: input.challanId,
        summary: `Challan ${r.number} paid at the bank (${input.bankRef}), receipt ${r.receipt}`,
      }),
    },
    ({ tx }, input) =>
      payChallan(tx, ctx, input.challanId, input.paidOn, input.bankRef),
    raw,
  )
}

export const cancelChallanSchema = z.object({ challanId: z.string().min(1) })

export function cancelChallanFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ number: string }>> {
  return runAction(
    ctx,
    {
      input: cancelChallanSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "challan",
        recordId: input.challanId,
        summary: `Challan ${r.number} cancelled`,
      }),
    },
    async ({ tx }, input) => {
      const c = await tx.challan.findFirst({
        where: { id: input.challanId },
        select: { id: true, number: true, status: true },
      })
      if (!c) throw new ActionError("This challan no longer exists.")
      if (c.status !== "UNPAID")
        throw new ActionError("Only an unpaid challan can be cancelled.")
      await tx.challan.update({
        where: { id: c.id },
        data: { status: "CANCELLED" },
      })
      return { number: c.number }
    },
    raw,
  )
}

// ---- Bank reconciliation ----

export const reconcileSchema = z.object({
  rows: z
    .array(
      z.object({
        date: z.string().max(40),
        reference: z.string().max(60),
        amount: z.number(),
      }),
    )
    .min(1, "The bank file has no rows.")
    .max(5000),
})

export type ReconcileResult = {
  date: string
  reference: string
  amount: number
  status: ReconcileStatus
  challan: string | null
  student: string | null
  /** Marked paid by this run, with its receipt. */
  receipt: string | null
}

/**
 * Matches a bank statement to unpaid challans by reference. Only exact
 * matches (same reference, same amount) are marked paid; everything else is
 * listed for a person to check.
 */
export function reconcileFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ results: ReconcileResult[]; paid: number }>> {
  return runAction(
    ctx,
    {
      input: reconcileSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "fees",
        recordType: "reconciliation",
        recordId: "",
        summary: `Bank file reconciled: ${input.rows.length} rows, ${r.paid} challans marked paid`,
      }),
    },
    async ({ tx }, input) => {
      const today = campusToday()
      const open = await tx.challan.findMany({
        where: {
          status: "UNPAID",
          validUntil: { gte: new Date(today) },
          invoiceId: { not: null },
        },
        select: {
          id: true,
          number: true,
          studentId: true,
          amount: true,
          lateFee: true,
          dueOn: true,
          validUntil: true,
        },
      })
      const students = await tx.student.findMany({
        where: { id: { in: open.map((c) => c.studentId) } },
        select: { id: true, name: true },
      })
      const name = new Map(students.map((s) => [s.id, s.name]))
      const byNumber = new Map(open.map((c) => [c.number, c]))
      const matched = reconcile(
        input.rows,
        open.map((c) => ({
          ref: c.number,
          payable: challanAmount(
            {
              amount: num(c.amount),
              lateFee: num(c.lateFee),
              dueOn: iso(c.dueOn),
              validUntil: iso(c.validUntil),
            },
            today,
          ).payable,
        })),
      )
      let paid = 0
      const results: ReconcileResult[] = []
      for (const m of matched) {
        const c = m.ref ? byNumber.get(m.ref) : undefined
        let receipt: string | null = null
        if (m.status === "Matched" && c) {
          // A bank date in the past is the paid-on date; anything else falls back to today.
          const paidOn =
            /^\d{4}-\d{2}-\d{2}$/.test(m.row.date) && m.row.date <= today
              ? m.row.date
              : today
          receipt = (await payChallan(tx, ctx, c.id, paidOn, m.row.reference))
            .receipt
          paid += 1
        }
        results.push({
          date: m.row.date,
          reference: m.row.reference,
          amount: m.row.amount,
          status: m.status,
          challan: c?.number ?? null,
          student: c ? (name.get(c.studentId) ?? null) : null,
          receipt,
        })
      }
      return { results, paid }
    },
    raw,
  )
}
