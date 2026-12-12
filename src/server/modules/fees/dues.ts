import "server-only"
import { z } from "zod"
import {
  daysBetween,
  instalmentStatus,
  lateFeeDue,
  type InstalmentLike,
} from "@/lib/finance-rules"
import { isDefaulter, type DefaulterRule } from "@/lib/fees-rules"
import type { Currency } from "@/lib/format"
import type { TenantSettings } from "@/lib/tenancy"
import { campusToday } from "@/lib/time"
import { runAction, type ActionResult } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { requireFeesDesk } from "./access"
import { refreshInvoice } from "./invoices"

// Dues: every instalment with money still owed, as it stands today.
// Late fees are charged by an audited action (until the B5 daily job):
// once per instalment, after its due date plus the plan's grace days.
// Permission row: "fees".

/** Used when an invoice has no plan any more. */
const DEFAULT_PLAN = { lateFee: 0, graceDays: 7 }
const DEFAULT_RULE: DefaulterRule = { minDaysOverdue: 30, minAmount: 1 }

const iso = (d: Date) => d.toISOString().slice(0, 10)
const num = (v: unknown) => Number(v)

export type DueStatus = "Due" | "Partial" | "Overdue"

export type DueRow = {
  /** The instalment id. */
  key: string
  invoiceId: string
  invoiceNumber: string
  studentId: string
  studentNo: string
  student: string
  /** Primary guardian's phone, else the student's. */
  phone: string
  batch: string
  label: string
  due: string
  currency: Currency
  /** Owed now, charged late fee included. */
  outstanding: number
  /** Late fee already charged. */
  lateFee: number
  /** Late fee the next "Charge late fees" would add. */
  lateFeeDue: number
  daysOverdue: number
  status: DueStatus
  remindedOn: string | null
}

/** Open instalments of live invoices, with what the rules need. */
function openInstalments(db: TenantDb | TenantTx) {
  return db.instalment.findMany({
    where: {
      status: { notIn: ["PAID", "WAIVED"] },
      invoice: { status: { not: "CANCELLED" } },
    },
    orderBy: [{ dueOn: "asc" }, { seq: "asc" }],
    select: {
      id: true,
      seq: true,
      label: true,
      dueOn: true,
      amount: true,
      paid: true,
      lateFee: true,
      status: true,
      remindedAt: true,
      invoice: {
        select: {
          id: true,
          number: true,
          currency: true,
          feePlan: { select: { lateFee: true, graceDays: true } },
          enrolment: { select: { batch: { select: { code: true } } } },
          student: {
            select: {
              id: true,
              studentNo: true,
              name: true,
              phone: true,
              guardians: {
                orderBy: { isPrimary: "desc" },
                take: 1,
                select: { guardian: { select: { phone: true } } },
              },
            },
          },
        },
      },
    },
  })
}
type OpenInstalment = Awaited<ReturnType<typeof openInstalments>>[number]

const planOf = (i: OpenInstalment) =>
  i.invoice.feePlan
    ? {
        lateFee: num(i.invoice.feePlan.lateFee),
        graceDays: i.invoice.feePlan.graceDays,
      }
    : DEFAULT_PLAN

const likeOf = (i: OpenInstalment): InstalmentLike => ({
  seq: i.seq,
  label: i.label,
  dueOn: iso(i.dueOn),
  amount: num(i.amount),
  paid: num(i.paid),
  lateFee: num(i.lateFee),
  waived: false,
})

export async function listDues(
  ctx: Context,
  filter: { status?: "Due" | "Overdue" } = {},
): Promise<DueRow[]> {
  await requireFeesDesk(ctx)
  const today = campusToday()
  const rows = await openInstalments(ctx.db)
  return rows.flatMap((i) => {
    const like = likeOf(i)
    const outstanding = like.amount + like.lateFee - like.paid
    if (outstanding <= 0) return []
    const plan = planOf(i)
    const status = instalmentStatus(like, today, plan.graceDays) as DueStatus
    if (filter.status === "Overdue" && status !== "Overdue") return []
    if (filter.status === "Due" && status === "Overdue") return []
    const s = i.invoice.student
    return [
      {
        key: i.id,
        invoiceId: i.invoice.id,
        invoiceNumber: i.invoice.number,
        studentId: s.id,
        studentNo: s.studentNo,
        student: s.name,
        phone: s.guardians[0]?.guardian.phone ?? s.phone,
        batch: i.invoice.enrolment?.batch.code ?? "—",
        label: i.label,
        due: like.dueOn,
        currency: i.invoice.currency,
        outstanding,
        lateFee: like.lateFee,
        lateFeeDue: lateFeeDue(like, today, plan),
        daysOverdue: Math.max(0, daysBetween(like.dueOn, today)),
        status,
        remindedOn: i.remindedAt ? campusToday(i.remindedAt) : null,
      },
    ]
  })
}

/** Charges the plan's late fee on every instalment that has passed its grace days and has none yet. */
export function chargeLateFeesFor(
  ctx: Context,
): Promise<ActionResult<{ charged: number; amount: number }>> {
  return runAction(
    ctx,
    {
      input: z.object({}),
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (_input, r) => ({
        action: "update",
        module: "fees",
        recordType: "late_fee",
        recordId: "",
        summary: `Late fees charged on ${r.charged} instalment${r.charged === 1 ? "" : "s"} (${r.amount} in all)`,
      }),
    },
    async ({ tx }) => {
      const today = campusToday()
      const touched = new Set<string>()
      let charged = 0
      let amount = 0
      for (const i of await openInstalments(tx)) {
        const fee = lateFeeDue(likeOf(i), today, planOf(i))
        if (fee <= 0) continue
        await tx.instalment.update({
          where: { id: i.id },
          data: { lateFee: fee },
        })
        touched.add(i.invoice.id)
        charged += 1
        amount += fee
      }
      for (const id of touched) await refreshInvoice(tx, id)
      return { charged, amount }
    },
    {},
  )
}

/** The institute's defaulter rule (Settings), or 30 days and any amount. */
export async function defaulterRule(ctx: Context): Promise<DefaulterRule> {
  const tenant = await ctx.db.tenant.findUniqueOrThrow({
    where: { id: ctx.tenantId },
    select: { settings: true },
  })
  return (tenant.settings as TenantSettings).defaulterRule ?? DEFAULT_RULE
}

/** Overdue instalments that meet the defaulter rule. */
export async function listDefaulters(
  ctx: Context,
  rule?: DefaulterRule,
): Promise<DueRow[]> {
  const [rows, applied] = await Promise.all([
    listDues(ctx, { status: "Overdue" }),
    rule ?? defaulterRule(ctx),
  ])
  return rows.filter((r) =>
    isDefaulter(
      { dueOn: r.due, outstanding: r.outstanding },
      campusToday(),
      applied,
    ),
  )
}
