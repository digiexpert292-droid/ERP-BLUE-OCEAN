import "server-only"
import { z } from "zod"
import { postings } from "@/lib/accounting-rules"
import {
  basicLabel,
  buildPayslip,
  countWorkingDays,
  joiningShare,
  monthEnd,
  monthStart,
  VISITING_WHT,
  type Employee,
  type PayBasis,
  type PayLine,
  type PayrollStatus,
  type Payslip,
} from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantDb, TenantTx } from "@/server/db/tenant-scope"
import { AccessError, canDo, requirePermission } from "@/server/guards/guards"
import { nextId } from "@/server/ids/next-id"
import { postEntry } from "@/server/modules/accounting/journal"
import { deliverAfterCommit, notifyUsers } from "@/server/modules/comms/deliver"
import { hoursTaught } from "./attendance"
import { holidayDates, unpaidDaysIn } from "./leave"
import { dateOf, isoDay, loadPeople, ownHrLinks } from "./people"

// Monthly payroll (Call 3): HR prepares a Draft (re-preparing replaces its
// payslips), Admin or HR approves (and may send it back to Draft until it is
// paid), Accounts marks it paid — which posts one journal entry (Dr Salaries,
// Cr Bank, Cr Tax payable) and emails payslips. A paid run is frozen.

type Db = TenantDb | TenantTx

const statusLabel: Record<string, PayrollStatus> = {
  DRAFT: "Draft",
  APPROVED: "Approved",
  PAID: "Paid",
}
const basisLabel: Record<string, PayBasis> = {
  MONTHLY: "Monthly",
  HOURLY: "Hourly",
}
const monthOf = (d: Date) => isoDay(d).slice(0, 7)
const num = (v: unknown) => Number(v)

/** Who may see pay: "staff" or "expenses" view. */
const canReadPay = async (ctx: Context) =>
  (await canDo(ctx, "staff", "view")) || (await canDo(ctx, "expenses", "view"))

async function requireReader(ctx: Context) {
  if (await canReadPay(ctx)) return
  await requirePermission(ctx, "staff", "view")
}

export type RunSummary = {
  month: string
  status: PayrollStatus
  paidOn?: string
  approvedBy?: string
  people: number
  gross: number
  tax: number
  net: number
}

export async function payrollRuns(ctx: Context): Promise<RunSummary[]> {
  await requireReader(ctx)
  const runs = await ctx.db.payrollRun.findMany({
    orderBy: { month: "desc" },
    include: {
      approvedBy: { select: { name: true } },
      payslips: { select: { gross: true, tax: true, net: true } },
    },
  })
  return runs.map((r) => ({
    month: monthOf(r.month),
    status: statusLabel[r.status]!,
    paidOn: r.paidOn ? isoDay(r.paidOn) : undefined,
    approvedBy: r.approvedBy?.name,
    people: r.payslips.length,
    gross: r.payslips.reduce((n, p) => n + num(p.gross), 0),
    tax: r.payslips.reduce((n, p) => n + num(p.tax), 0),
    net: r.payslips.reduce((n, p) => n + num(p.net), 0),
  }))
}

type SlipRow = {
  number: string
  userId: string
  payBasis: string
  hours: unknown
  rate: unknown
  basic: unknown
  allowances: unknown
  adjustments: unknown
  tax: unknown
  gross: unknown
  net: unknown
  bankAccount: string | null
}

/** A stored payslip back in the screen's shape. */
function toPayslip(month: string, s: SlipRow): Payslip {
  const basis = basisLabel[s.payBasis]!
  const hours = s.hours == null ? undefined : num(s.hours)
  const rate = s.rate == null ? undefined : num(s.rate)
  const extra = (Array.isArray(s.adjustments) ? s.adjustments : []) as PayLine[]
  const from = extra.find((l) => l.from)?.from
  const earnings: PayLine[] =
    basis === "Hourly"
      ? [
          {
            label: `Teaching ${hours ?? 0} h × ${(rate ?? 0).toLocaleString("en-US")}`,
            amount: num(s.basic),
          },
        ]
      : [{ label: basicLabel(from), amount: num(s.basic) }]
  if (num(s.allowances) > 0)
    earnings.push({ label: "Allowances", amount: num(s.allowances) })
  earnings.push(...extra.filter((l) => l.amount > 0))
  const deductions: PayLine[] = [
    {
      label:
        basis === "Hourly"
          ? `Withholding tax (${VISITING_WHT * 100}%)`
          : "Income tax",
      amount: num(s.tax),
    },
    ...extra
      .filter((l) => l.amount < 0)
      .map((l) => ({ label: l.label, amount: -l.amount })),
  ]
  return {
    number: s.number,
    month,
    employeeId: s.userId,
    payBasis: basis,
    hours,
    rate,
    earnings,
    deductions,
    gross: num(s.gross),
    tax: num(s.tax),
    net: num(s.net),
    from,
    bank: s.bankAccount ?? "",
  }
}

export type RunDetail = {
  month: string
  status: PayrollStatus
  paidOn?: string
  approvedBy?: string
  payslips: Payslip[]
  employees: Employee[]
}

export async function payrollRun(
  ctx: Context,
  month: string,
): Promise<RunDetail | null> {
  await requireReader(ctx)
  if (!/^\d{4}-\d{2}$/.test(month)) return null
  const run = await ctx.db.payrollRun.findFirst({
    where: { month: dateOf(monthStart(month)) },
    include: {
      approvedBy: { select: { name: true } },
      payslips: { orderBy: { number: "asc" } },
    },
  })
  if (!run) return null
  const people = await loadPeople(ctx.db, { on: monthEnd(month), left: true })
  return {
    month,
    status: statusLabel[run.status]!,
    paidOn: run.paidOn ? isoDay(run.paidOn) : undefined,
    approvedBy: run.approvedBy?.name,
    payslips: run.payslips.map((s) => toPayslip(month, s)),
    employees: people.filter((p) =>
      run.payslips.some((s) => s.userId === p.id),
    ),
  }
}

const monthInput = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a month."),
})

/** Prepares (or re-prepares) a Draft run. Needs "staff" full. */
export function preparePayrollFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; people: number }>> {
  return runAction(
    ctx,
    {
      input: monthInput,
      module: "payroll",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "expenses",
        recordType: "payroll_run",
        recordId: r.id,
        summary: `Payroll prepared for ${input.month}: ${r.people} payslips`,
      }),
    },
    async ({ tx }, { month }) => {
      if (month > campusToday().slice(0, 7))
        throw new ActionError("You can't prepare payroll for a future month.")
      const existing = await tx.payrollRun.findFirst({
        where: { month: dateOf(monthStart(month)) },
        select: { id: true, status: true },
      })
      if (existing && existing.status !== "DRAFT")
        throw new ActionError(
          existing.status === "PAID"
            ? "This month is already paid. Fix mistakes in next month's run."
            : "This month is already approved. Send it back to draft to change it.",
        )
      const run =
        existing ??
        (await tx.payrollRun.create({
          data: { tenantId: ctx.tenantId, month: dateOf(monthStart(month)) },
          select: { id: true, status: true },
        }))
      await tx.payslip.deleteMany({ where: { runId: run.id } })

      // The terms in force at the end of the month; a raise that starts later waits.
      const last = monthEnd(month)
      const [people, taught, unpaid, holidays] = await Promise.all([
        loadPeople(tx, { on: last }),
        hoursTaught(tx, month),
        unpaidDaysIn(tx, month),
        holidayDates(tx, monthStart(month), last),
      ])
      let count = 0
      for (const p of people) {
        if (p.joined > last) continue
        const hours = taught.get(p.id) ?? 0
        if (p.payBasis === "Hourly" && (!hours || !p.rate)) continue
        if (p.payBasis === "Monthly" && !p.salary) continue
        // A monthly salary counts from the joining date.
        const share =
          p.payBasis === "Monthly" ? joiningShare(month, p.joined) : 1
        if (!share) continue
        const from = share < 1 ? p.joined : undefined
        const slip = buildPayslip({
          payBasis: p.payBasis,
          salary: p.salary,
          rate: p.rate,
          allowances: p.allowances,
          hours,
          isTrainer: p.kind === "Trainer",
          unpaidDays: p.payBasis === "Monthly" ? (unpaid.get(p.id) ?? 0) : 0,
          share,
          from,
          workingDays: countWorkingDays(
            from ?? monthStart(month),
            last,
            holidays,
          ),
        })
        const allowances =
          p.payBasis === "Monthly" ? Math.round(p.allowances * share) : 0
        const fixed = allowances > 0 ? 2 : 1
        const adjustments = [
          ...slip.earnings.slice(fixed),
          ...slip.deductions
            .slice(1)
            .map((l) => ({ label: l.label, amount: -l.amount })),
          ...(from ? [{ label: "Joined this month", amount: 0, from }] : []),
        ]
        await tx.payslip.create({
          data: {
            tenantId: ctx.tenantId,
            number: await nextId(tx, ctx.tenantId, "payslip", {
              prefix: "",
              year: Number(month.slice(0, 4)),
            }),
            runId: run.id,
            userId: p.id,
            payBasis: p.payBasis === "Hourly" ? "HOURLY" : "MONTHLY",
            hours: p.kind === "Trainer" ? hours : null,
            rate: p.rate ?? null,
            basic: slip.earnings[0]!.amount,
            allowances,
            adjustments,
            tax: slip.tax,
            gross: slip.gross,
            net: slip.net,
            bankAccount: p.bank || null,
          },
        })
        count++
      }
      return { id: run.id, people: count }
    },
    raw,
  )
}

/** Approves a Draft run with payslips. Needs "staff" full. */
export function approvePayrollFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: monthInput,
      module: "payroll",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "approve",
        module: "expenses",
        recordType: "payroll_run",
        recordId: r.id,
        summary: `Payroll approved for ${input.month}`,
      }),
    },
    async ({ tx }, { month }) => {
      const run = await tx.payrollRun.findFirst({
        where: { month: dateOf(monthStart(month)) },
        select: {
          id: true,
          status: true,
          _count: { select: { payslips: true } },
        },
      })
      if (!run) throw new ActionError("Prepare this month's payroll first.")
      if (run.status !== "DRAFT")
        throw new ActionError("This payroll is already approved.")
      if (!run._count.payslips)
        throw new ActionError("There are no payslips to approve.")
      await tx.payrollRun.update({
        where: { id: run.id },
        data: {
          status: "APPROVED",
          approvedById: ctx.viewer!.membershipId,
          approvedAt: new Date(),
        },
      })
      return { id: run.id }
    },
    raw,
  )
}

/**
 * Sends an Approved run back to Draft so a mistake can be fixed before it is
 * paid; its payslips leave the portals until it is approved again. Needs
 * "staff" full.
 */
export function reopenPayrollFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      input: monthInput,
      module: "payroll",
      permission: { module: "staff", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "expenses",
        recordType: "payroll_run",
        recordId: r.id,
        summary: `Payroll for ${input.month} sent back to draft`,
      }),
    },
    async ({ tx }, { month }) => {
      const run = await tx.payrollRun.findFirst({
        where: { month: dateOf(monthStart(month)) },
        select: { id: true },
      })
      if (!run) throw new ActionError("There is no payroll for this month.")
      const done = await tx.payrollRun.updateMany({
        where: { id: run.id, status: "APPROVED" },
        data: { status: "DRAFT", approvedById: null, approvedAt: null },
      })
      if (!done.count)
        throw new ActionError(
          "Only an approved payroll that is not paid yet can go back to draft.",
        )
      return { id: run.id }
    },
    raw,
  )
}

export const paidSchema = monthInput.extend({
  paidOn: z.iso.date("Enter the payment date."),
})

/**
 * Accounts marks an Approved run paid: one journal entry (when the books are
 * open), then each person is emailed after commit. Needs "expenses" full.
 */
export async function markPayrollPaidFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; posted: boolean }>> {
  const r = await runAction<
    typeof paidSchema,
    { id: string; posted: boolean; outbox: string[] }
  >(
    ctx,
    {
      input: paidSchema,
      module: "payroll",
      permission: { module: "expenses", level: "full" },
      audit: (input, r) => ({
        action: "update",
        module: "expenses",
        recordType: "payroll_run",
        recordId: r.id,
        summary: `Payroll for ${input.month} marked paid on ${input.paidOn}`,
      }),
    },
    async ({ tx }, { month, paidOn }) => {
      if (paidOn > campusToday())
        throw new ActionError("The payment date can't be in the future.")
      const run = await tx.payrollRun.findFirst({
        where: { month: dateOf(monthStart(month)) },
        include: {
          payslips: {
            select: { userId: true, number: true, net: true, tax: true },
          },
        },
      })
      if (!run) throw new ActionError("There is no payroll for this month.")
      const done = await tx.payrollRun.updateMany({
        where: { id: run.id, status: "APPROVED" },
        data: { status: "PAID", paidOn: dateOf(paidOn) },
      })
      if (!done.count)
        throw new ActionError(
          run.status === "PAID"
            ? "This payroll is already paid."
            : "Approve this payroll first.",
        )
      const net = run.payslips.reduce((n, p) => n + num(p.net), 0)
      const tax = run.payslips.reduce((n, p) => n + num(p.tax), 0)
      let posted = false
      if (ctx.modules.has("accounting") && (await tx.ledgerAccount.count())) {
        const entry = postings.payroll({
          month,
          paidOn,
          gross: net + tax,
          net,
          tax,
        })
        await postEntry(tx, ctx, {
          ...entry,
          source: "Payroll",
          sourceId: run.id,
        })
        posted = true
      }
      const outbox: string[] = []
      const linkFor = await ownHrLinks(
        tx,
        run.payslips.map((p) => p.userId),
      )
      for (const p of run.payslips)
        outbox.push(
          ...(await notifyUsers(tx, {
            userIds: [p.userId],
            type: "Payroll",
            title: `Your payslip for ${month} is ready`,
            detail: `${p.number} · net pay PKR ${num(p.net).toLocaleString("en-US")}, paid on ${paidOn}`,
            link: linkFor(p.userId),
            channels: ["Portal", "Email"],
            source: "Payroll",
            sourceId: run.id,
          })),
        )
      return { id: run.id, posted, outbox }
    },
    raw,
  )
  if (!r.ok) return r
  await deliverAfterCommit(ctx.tenantId, r.data.outbox)
  return { ok: true, data: { id: r.data.id, posted: r.data.posted } }
}

export type MyPayslip = Payslip & { status: PayrollStatus }

/** The viewer's own payslips from Approved and Paid runs, newest first. */
export async function myPayslips(ctx: Context): Promise<MyPayslip[]> {
  if (!ctx.viewer) throw new AccessError("SIGN_IN")
  return payslipsOf(ctx.db, ctx.viewer.membershipId)
}

/** One person's payslips from Approved and Paid runs (no permission check). */
export async function payslipsOf(db: Db, userId: string): Promise<MyPayslip[]> {
  const rows = await db.payslip.findMany({
    where: {
      userId,
      run: { status: { in: ["APPROVED", "PAID"] } },
    },
    include: { run: { select: { month: true, status: true } } },
    orderBy: { run: { month: "desc" } },
  })
  return rows.map((s) => ({
    ...toPayslip(monthOf(s.run.month), s),
    status: statusLabel[s.run.status]!,
  }))
}

/** Net pay by person for a month (approved or paid runs). */
async function netPay(db: Db, month: string): Promise<Map<string, number>> {
  const slips = await db.payslip.findMany({
    where: {
      run: {
        month: dateOf(monthStart(month)),
        status: { in: ["APPROVED", "PAID"] },
      },
    },
    select: { userId: true, net: true },
  })
  return new Map(slips.map((s) => [s.userId, num(s.net)]))
}

export type TrainerReportRow = {
  userId: string
  name: string
  href: string
  type: "Full-time" | "Visiting"
  payBasis: PayBasis
  batches: number
  students: number
  /** Hours taught in each requested month, in order. */
  hours: number[]
  /** Approved leave days this calendar year. */
  leaveDays: number
  /** Net pay in `payMonth` (approved or paid runs); null if none or hidden. */
  pay: number | null
}

/**
 * Teaching load and leave per trainer for the trainer report ("reports" view).
 * Pay is only read for viewers who may see payroll; `showPay` says which.
 */
export async function trainerReport(
  ctx: Context,
  months: string[],
  payMonth: string,
): Promise<{ rows: TrainerReportRow[]; showPay: boolean }> {
  await requirePermission(ctx, "reports", "view")
  const showPay = await canReadPay(ctx)
  const year = campusToday().slice(0, 4)
  const [trainers, people, byMonth, pay, leave] = await Promise.all([
    ctx.db.trainer.findMany({
      where: { userId: { not: null }, status: { not: "INACTIVE" } },
      select: {
        userId: true,
        contractType: true,
        batches: {
          select: {
            batch: {
              select: {
                _count: {
                  select: {
                    enrolments: {
                      where: { status: { in: ["ACTIVE", "PENDING_PAYMENT"] } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
    loadPeople(ctx.db),
    Promise.all(months.map((m) => hoursTaught(ctx.db, m))),
    showPay ? netPay(ctx.db, payMonth) : new Map<string, number>(),
    ctx.db.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: {
          gte: dateOf(`${year}-01-01`),
          lte: dateOf(`${year}-12-31`),
        },
      },
      select: { userId: true, days: true },
    }),
  ])
  const rows = trainers.flatMap((t): TrainerReportRow[] => {
    const p = people.find((x) => x.id === t.userId)
    if (!p) return []
    return [
      {
        userId: p.id,
        name: p.name,
        href: p.href,
        type: t.contractType === "VISITING" ? "Visiting" : "Full-time",
        payBasis: p.payBasis,
        batches: t.batches.length,
        students: t.batches.reduce((n, b) => n + b.batch._count.enrolments, 0),
        hours: byMonth.map((h) => h.get(p.id) ?? 0),
        leaveDays: leave
          .filter((l) => l.userId === p.id)
          .reduce((n, l) => n + num(l.days), 0),
        pay: pay.get(p.id) ?? null,
      },
    ]
  })
  return { rows, showPay }
}

/** Every payslip of every run, newest month first (custom export). */
export async function payrollExport(ctx: Context) {
  await requireReader(ctx)
  const [slips, people] = await Promise.all([
    ctx.db.payslip.findMany({
      include: { run: { select: { month: true, status: true } } },
      orderBy: [{ run: { month: "desc" } }, { number: "asc" }],
    }),
    loadPeople(ctx.db, { left: true }),
  ])
  return slips.map((p) => ({
    Month: monthOf(p.run.month),
    Payslip: p.number,
    Name: people.find((x) => x.id === p.userId)?.name ?? "Former staff",
    Basis: basisLabel[p.payBasis]!,
    Hours: p.hours == null ? "" : num(p.hours),
    Gross: num(p.gross),
    Tax: num(p.tax),
    Net: num(p.net),
    Status: statusLabel[p.run.status]!,
  }))
}
