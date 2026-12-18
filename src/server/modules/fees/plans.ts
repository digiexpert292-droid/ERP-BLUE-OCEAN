import "server-only"
import type { Prisma } from "@/generated/prisma/client"
import { z } from "zod"
import {
  paymentSchedules,
  planTotal,
  scheduleById,
  type FeePlan,
} from "@/lib/finance-rules"
import { formatMoney, type Currency } from "@/lib/format"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"

// Fee plans: a course's price in one currency, its instalment schedule and
// its late-fee rule. Invoices copy their amounts from a plan, so a plan that
// an invoice already uses may only be renamed or switched off.
// Permission row: "fees".

export type FeePlanView = FeePlan & {
  course: string
  courseCode: string
  total: number
  /** Invoices made from this plan; a used plan keeps its amounts. */
  invoices: number
}

/** What `fee_plans.schedule` holds. */
type StoredSchedule = { scheduleId: string; steps: Prisma.InputJsonValue }

const select = {
  id: true,
  courseId: true,
  name: true,
  currency: true,
  admission: true,
  tuition: true,
  exam: true,
  schedule: true,
  lateFee: true,
  graceDays: true,
  active: true,
  course: { select: { name: true, code: true } },
  _count: { select: { invoices: true } },
} as const

type Row = {
  id: string
  courseId: string
  name: string
  currency: Currency
  admission: unknown
  tuition: unknown
  exam: unknown
  schedule: unknown
  lateFee: unknown
  graceDays: number
  active: boolean
  course: { name: string; code: string }
  _count: { invoices: number }
}

/** The instalment schedule a stored plan uses (the default if unknown). */
export const planScheduleId = (schedule: unknown) =>
  scheduleById((schedule as StoredSchedule | null)?.scheduleId ?? "").id

/** The columns a plan choice needs, for `planChoice`. */
export const planChoiceSelect = {
  id: true,
  name: true,
  currency: true,
  admission: true,
  tuition: true,
  exam: true,
} as const

/** A plan as a select option: "HNC Standard · Rs 220,000". */
export function planChoice(p: {
  id: string
  name: string
  currency: Currency
  admission: unknown
  tuition: unknown
  exam: unknown
}) {
  const total = planTotal({
    admission: Number(p.admission),
    tuition: Number(p.tuition),
    exam: Number(p.exam),
  })
  return { value: p.id, label: `${p.name} · ${formatMoney(total, p.currency)}` }
}

function toView(p: Row): FeePlanView {
  const amounts = {
    admission: Number(p.admission),
    tuition: Number(p.tuition),
    exam: Number(p.exam),
  }
  return {
    id: p.id,
    courseId: p.courseId,
    course: p.course.name,
    courseCode: p.course.code,
    name: p.name,
    currency: p.currency,
    ...amounts,
    total: planTotal(amounts),
    scheduleId: planScheduleId(p.schedule),
    lateFee: Number(p.lateFee),
    graceDays: p.graceDays,
    active: p.active,
    invoices: p._count.invoices,
  }
}

export async function listFeePlans(ctx: Context): Promise<FeePlanView[]> {
  await requirePermission(ctx, "fees", "view")
  const rows = await ctx.db.feePlan.findMany({
    orderBy: [
      { course: { code: "asc" } },
      { currency: "asc" },
      { name: "asc" },
    ],
    select,
  })
  return rows.map(toView)
}

/** Active plans for a course, offered when a student enrols. */
export async function activeFeePlans(
  ctx: Context,
  courseId: string,
): Promise<FeePlanView[]> {
  await requirePermission(ctx, "fees", "view")
  const rows = await ctx.db.feePlan.findMany({
    where: { courseId, active: true },
    orderBy: [{ currency: "asc" }, { name: "asc" }],
    select,
  })
  return rows.map(toView)
}

export type PlanCourse = { id: string; code: string; name: string }

/** Courses a plan can price: running or upcoming ones, for the fees screen. */
export async function feePlanCourses(ctx: Context): Promise<PlanCourse[]> {
  await requirePermission(ctx, "fees", "view")
  return ctx.db.course.findMany({
    where: { status: { not: "ARCHIVED" } },
    orderBy: { code: "asc" },
    select: { id: true, code: true, name: true },
  })
}

const money = z.coerce.number().int("Use whole amounts.").min(0).max(99_999_999)
const scheduleIds = paymentSchedules.map((s) => s.id) as [string, ...string[]]

const planFields = {
  name: z.string().trim().min(3, "Enter the plan name.").max(120),
  admission: money,
  tuition: money,
  exam: money,
  scheduleId: z.enum(scheduleIds, "Choose a schedule."),
  lateFee: money,
  graceDays: z.coerce.number().int().min(0).max(60),
  active: z.boolean(),
}
// Tuition is the course's price; admission and exam fees may be nothing.
const hasTotal = (v: { admission: number; tuition: number; exam: number }) =>
  v.tuition > 0 && planTotal(v) > 0
const totalMessage = {
  message: "Enter the tuition fee (more than 0).",
  path: ["tuition"],
}

export const newPlanSchema = z
  .object({
    courseId: z.string().min(1, "Choose a course."),
    currency: z.enum(["PKR", "SAR", "EUR"]),
    ...planFields,
  })
  .refine(hasTotal, totalMessage)

export const editPlanSchema = z
  .object({ id: z.string().min(1), ...planFields })
  .refine(hasTotal, totalMessage)

const write = {
  module: "fees" as const,
  permission: { module: "fees" as const, level: "full" as const },
}

const stored = (scheduleId: string): StoredSchedule => ({
  scheduleId,
  steps: scheduleById(scheduleId).steps as Prisma.InputJsonValue,
})

export function createFeePlanFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: newPlanSchema,
      audit: (input, r) => ({
        action: "create",
        module: "fees",
        recordType: "fee_plan",
        recordId: r.id,
        summary: `Fee plan added: ${input.name} (${input.currency} ${planTotal(input)})`,
      }),
    },
    async ({ tx }, input) => {
      const course = await tx.course.findFirst({
        where: { id: input.courseId },
        select: { id: true },
      })
      if (!course)
        throw new ActionError("Choose a course.", {
          courseId: ["Choose a course."],
        })
      return tx.feePlan.create({
        data: {
          tenantId: ctx.tenantId,
          courseId: input.courseId,
          name: input.name,
          currency: input.currency,
          admission: input.admission,
          tuition: input.tuition,
          exam: input.exam,
          schedule: stored(input.scheduleId),
          lateFee: input.lateFee,
          graceDays: input.graceDays,
          active: input.active,
        },
        select: { id: true },
      })
    },
    raw,
  )
}

export function updateFeePlanFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: editPlanSchema,
      audit: (input) => ({
        action: "update",
        module: "fees",
        recordType: "fee_plan",
        recordId: input.id,
        summary: `Fee plan updated: ${input.name}`,
        changes: input,
      }),
    },
    async ({ tx }, input) => {
      const plan = await tx.feePlan.findFirst({
        where: { id: input.id },
        select,
      })
      if (!plan) throw new ActionError("This fee plan no longer exists.")
      const current = toView(plan)
      const pricing = [
        "admission",
        "tuition",
        "exam",
        "scheduleId",
        "lateFee",
        "graceDays",
      ] as const
      if (current.invoices > 0 && pricing.some((k) => current[k] !== input[k]))
        throw new ActionError(
          "Invoices already use this plan, so only its name and active switch can change. Add a new plan for new prices.",
        )
      await tx.feePlan.update({
        where: { id: plan.id },
        data: {
          name: input.name,
          active: input.active,
          admission: input.admission,
          tuition: input.tuition,
          exam: input.exam,
          schedule: stored(input.scheduleId),
          lateFee: input.lateFee,
          graceDays: input.graceDays,
        },
      })
      return { id: plan.id }
    },
    raw,
  )
}

export const deleteFeePlanSchema = z.object({ id: z.string().min(1) })

/** Deletes a fee plan no invoice uses; a used plan can only be switched off. */
export function deleteFeePlanFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(
    ctx,
    {
      ...write,
      input: deleteFeePlanSchema,
      audit: (input) => ({
        action: "delete",
        module: "fees",
        recordType: "fee_plan",
        recordId: input.id,
        summary: "Fee plan deleted",
      }),
    },
    async ({ tx }, { id }) => {
      const plan = await tx.feePlan.findFirst({
        where: { id },
        select: { id: true, _count: { select: { invoices: true } } },
      })
      if (!plan) throw new ActionError("This fee plan no longer exists.")
      if (plan._count.invoices)
        throw new ActionError(
          "Invoices already use this fee plan. Switch it off instead, so no new student gets it.",
        )
      await tx.feePlan.delete({ where: { id } })
      return { id }
    },
    raw,
  )
}
