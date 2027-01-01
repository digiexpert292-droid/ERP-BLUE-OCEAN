import "server-only"
import { format } from "date-fns"
import { z } from "zod"
import { campusToday } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo, requirePermission } from "@/server/guards/guards"
import { createInvoiceFor } from "@/server/modules/fees/invoices"
import {
  listFeePlans,
  planChoice,
  planChoiceSelect,
  planScheduleId,
  type FeePlanView,
} from "@/server/modules/fees/plans"

// Enrolments: a student in a batch. Enrolling checks the batch is open and
// has a seat, and makes the fee invoice from the chosen plan in the same
// transaction. A course with no active fee plan enrols without an invoice;
// one can be added later, once the course has a plan.
// Permission rows: "students" (Students & enrolment), "fees" for late invoices.

const statusLabel = {
  PENDING_PAYMENT: "Awaiting payment",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const
const modeLabel = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  BLENDED: "Blended",
} as const

/** Enrolments that hold a seat (a cancelled one frees it). */
export const seated = { status: { not: "CANCELLED" as const } }
/** A batch that has not finished yet (its end date is today or later). */
export const notFinished = () => ({ endDate: { gte: new Date(campusToday()) } })

const dayLabel = (d: Date) =>
  format(
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
    "dd MMM yyyy",
  )
const dateLabel = (d: Date) => dayLabel(new Date(campusToday(d)))
const fieldError = (field: string, message: string) =>
  new ActionError(message, { [field]: [message] })

/**
 * The batch a student may join: not finished, with a free seat, and for the
 * chosen course when one is given. Throws a `batchId` field error otherwise.
 */
export async function openBatchOrThrow(
  tx: TenantTx,
  batchId: string,
  courseId?: string,
) {
  const batch = await tx.batch.findFirst({
    where: { id: batchId, ...notFinished() },
    select: {
      id: true,
      code: true,
      courseId: true,
      capacity: true,
      _count: { select: { enrolments: { where: seated } } },
    },
  })
  if (!batch) throw fieldError("batchId", "Choose an open batch.")
  if (courseId && batch.courseId !== courseId)
    throw fieldError("batchId", "This batch is for another course.")
  if (batch._count.enrolments >= batch.capacity)
    throw fieldError("batchId", "This batch is full.")
  return batch
}

/** Puts a student in a batch; a cancelled enrolment in the same batch is reopened. */
export async function enrolInBatch(
  tx: TenantTx,
  tenantId: string,
  studentId: string,
  batchId: string,
) {
  const existing = await tx.enrolment.findFirst({
    where: { studentId, batchId },
    select: { id: true, status: true },
  })
  if (existing && existing.status !== "CANCELLED")
    throw fieldError("batchId", "The student is already in this batch.")
  if (existing)
    return tx.enrolment.update({
      where: { id: existing.id },
      data: { status: "PENDING_PAYMENT", enrolledOn: new Date() },
      select: { id: true },
    })
  return tx.enrolment.create({
    data: { tenantId, studentId, batchId },
    select: { id: true },
  })
}

/**
 * The invoice for an enrolment made outside the New enrolment wizard (Add
 * student, CSV import, a late invoice), on the plan's own instalment
 * schedule: the chosen plan, or else the course's only active one. A course
 * with no active plan gets no invoice; one with several needs a choice.
 */
export async function invoiceEnrolment(
  tx: TenantTx,
  ctx: Context,
  enrolmentId: string,
  courseId: string,
  feePlanId = "",
): Promise<{ id: string; number: string } | null> {
  const plans = await tx.feePlan.findMany({
    where: { courseId, active: true, ...(feePlanId ? { id: feePlanId } : {}) },
    select: { id: true, schedule: true },
    take: 2,
  })
  if (!plans.length && !feePlanId) return null
  if (plans.length !== 1)
    throw fieldError("feePlanId", "Choose a fee plan for this course.")
  return createInvoiceFor(tx, ctx, {
    enrolmentId,
    feePlanId: plans[0]!.id,
    scheduleId: planScheduleId(plans[0]!.schedule),
  })
}

export type UninvoicedEnrolment = {
  id: string
  batch: string
  course: string
  student: { id: string; studentNo: string; name: string }
  /** The course's active fee plans; empty until one is set up. */
  plans: { value: string; label: string }[]
}

/**
 * A student's enrolments that never got an invoice although their course now
 * has an active fee plan, e.g. enrolled before the plan was set up.
 */
export const uninvoicedEnrolments = async (ctx: Context, studentId: string) =>
  (await unbilledEnrolments(ctx, studentId)).filter((e) => e.plans.length)

/** Enrolments with no invoice, their course having a fee plan or not. */
export async function unbilledEnrolments(
  ctx: Context,
  studentId?: string,
): Promise<UninvoicedEnrolment[]> {
  await requirePermission(ctx, "fees", "full")
  const rows = await ctx.db.enrolment.findMany({
    where: {
      ...(studentId ? { studentId } : {}),
      ...seated,
      invoice: { is: null },
    },
    orderBy: { enrolledOn: "asc" },
    select: {
      id: true,
      student: { select: { id: true, studentNo: true, name: true } },
      batch: {
        select: {
          code: true,
          course: {
            select: {
              name: true,
              feePlans: {
                where: { active: true },
                orderBy: { name: "asc" },
                select: planChoiceSelect,
              },
            },
          },
        },
      },
    },
  })
  return rows.map((e) => ({
    id: e.id,
    batch: e.batch.code,
    course: e.batch.course.name,
    student: e.student,
    plans: e.batch.course.feePlans.map(planChoice),
  }))
}

export const enrolmentInvoiceSchema = z.object({
  enrolmentId: z.string().min(1),
  feePlanId: z.string().min(1, "Choose a fee plan."),
})

/** Adds the invoice an enrolment is missing, from one of its course's plans. */
export function addEnrolmentInvoiceFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; student: string }>> {
  return runAction(
    ctx,
    {
      input: enrolmentInvoiceSchema,
      module: "fees",
      permission: { module: "fees", level: "full" },
      audit: (_input, r) => ({
        action: "create",
        module: "fees",
        recordType: "invoice",
        recordId: r.id,
        summary: `Invoice ${r.number} added for ${r.student}`,
      }),
    },
    async ({ tx }, input) => {
      const enrolment = await tx.enrolment.findFirst({
        where: { id: input.enrolmentId, ...seated },
        select: {
          id: true,
          batch: { select: { courseId: true } },
          student: { select: { studentNo: true, name: true } },
        },
      })
      if (!enrolment) throw new ActionError("This enrolment no longer exists.")
      const made = await invoiceEnrolment(
        tx,
        ctx,
        enrolment.id,
        enrolment.batch.courseId,
        input.feePlanId,
      )
      return {
        ...made!,
        student: `${enrolment.student.studentNo} ${enrolment.student.name}`,
      }
    },
    raw,
  )
}

export type EnrolmentRow = {
  id: string
  studentId: string
  studentNo: string
  student: string
  course: string
  batch: string
  intake: string
  date: string
  status: string
}

export async function listEnrolments(ctx: Context): Promise<EnrolmentRow[]> {
  await requirePermission(ctx, "students", "view")
  const rows = await ctx.db.enrolment.findMany({
    orderBy: { enrolledOn: "desc" },
    select: {
      id: true,
      enrolledOn: true,
      status: true,
      student: { select: { id: true, studentNo: true, name: true } },
      batch: {
        select: {
          code: true,
          course: { select: { name: true } },
          intake: { select: { name: true } },
        },
      },
    },
  })
  return rows.map((e) => ({
    id: e.id,
    studentId: e.student.id,
    studentNo: e.student.studentNo,
    student: e.student.name,
    course: e.batch.course.name,
    batch: e.batch.code,
    intake: e.batch.intake.name,
    date: dateLabel(e.enrolledOn),
    status: statusLabel[e.status],
  }))
}

export type EnrolmentChoices = {
  /** Students who are in no batch yet come first, then by name. */
  students: {
    id: string
    studentNo: string
    name: string
    /** Codes of the batches the student is in, newest first. */
    batches: { id: string; code: string }[]
  }[]
  courses: { id: string; name: string; level: number; batches: number }[]
  batches: {
    id: string
    courseId: string
    code: string
    detail: string
    seatsLeft: number
    start: string
    /** ISO start date: instalments are counted from it. */
    startIso: string
    /** ISO end date: no instalment falls due after it. */
    endIso: string
  }[]
  /** Active fee plans; empty when the viewer cannot see fees. */
  plans: Pick<
    FeePlanView,
    "id" | "courseId" | "name" | "currency" | "total" | "scheduleId"
  >[]
  /** Campus date today ("YYYY-MM-DD"): a late joiner's instalments start from it. */
  today: string
}

/** Everything the New enrolment wizard offers: students, and open batches by course. */
export async function enrolmentChoices(
  ctx: Context,
): Promise<EnrolmentChoices> {
  await requirePermission(ctx, "students", "view")
  const seeFees = await canDo(ctx, "fees", "view")
  const [students, batches, plans] = await Promise.all([
    ctx.db.student.findMany({
      where: { status: { notIn: ["COMPLETED", "WITHDRAWN"] } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        studentNo: true,
        name: true,
        enrolments: {
          where: seated,
          orderBy: { enrolledOn: "desc" },
          select: { batch: { select: { id: true, code: true } } },
        },
      },
    }),
    ctx.db.batch.findMany({
      where: notFinished(),
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        code: true,
        mode: true,
        capacity: true,
        startDate: true,
        endDate: true,
        course: {
          select: {
            id: true,
            name: true,
            programme: { select: { level: true } },
          },
        },
        intake: { select: { name: true } },
        _count: { select: { enrolments: { where: seated } } },
      },
    }),
    seeFees ? listFeePlans(ctx) : Promise.resolve([]),
  ])

  const courses = new Map<string, EnrolmentChoices["courses"][number]>()
  for (const b of batches) {
    const c = courses.get(b.course.id)
    if (c) c.batches += 1
    else
      courses.set(b.course.id, {
        id: b.course.id,
        name: b.course.name,
        level: b.course.programme.level,
        batches: 1,
      })
  }
  return {
    students: students
      .map((s) => ({
        id: s.id,
        studentNo: s.studentNo,
        name: s.name,
        batches: s.enrolments.map((e) => e.batch),
      }))
      .sort((a, b) => Number(!!a.batches.length) - Number(!!b.batches.length)),
    courses: [...courses.values()].sort((a, b) => a.name.localeCompare(b.name)),
    batches: batches.map((b) => ({
      id: b.id,
      courseId: b.course.id,
      code: b.code,
      detail: `${b.intake.name} · ${modeLabel[b.mode]}`,
      seatsLeft: Math.max(0, b.capacity - b._count.enrolments),
      start: dayLabel(b.startDate),
      startIso: b.startDate.toISOString().slice(0, 10),
      endIso: b.endDate.toISOString().slice(0, 10),
    })),
    plans: plans
      .filter((p) => p.active)
      .map(({ id, courseId, name, currency, total, scheduleId }) => ({
        id,
        courseId,
        name,
        currency,
        total,
        scheduleId,
      })),
    today: campusToday(),
  }
}

export const enrolSchema = z.object({
  studentId: z.string().min(1, "Choose a student."),
  courseId: z.string().min(1, "Choose a course."),
  batchId: z.string().min(1, "Choose a batch."),
  /** Empty only when the course has no active fee plan. */
  feePlanId: z.string().default(""),
  scheduleId: z.string().default(""),
})

export function enrolStudentFor(
  ctx: Context,
  raw: unknown,
): Promise<
  ActionResult<{
    id: string
    student: string
    batch: string
    invoice: string | null
  }>
> {
  return runAction(
    ctx,
    {
      input: enrolSchema,
      module: "core",
      permission: { module: "students", level: "full" },
      audit: (_input, e) => ({
        action: "create",
        module: "students",
        recordType: "enrolment",
        recordId: e.id,
        summary: `Enrolled ${e.student} in ${e.batch}${e.invoice ? ` (invoice ${e.invoice})` : ""}`,
      }),
    },
    async ({ tx }, input) => {
      const student = await tx.student.findFirst({
        where: { id: input.studentId },
        select: { id: true, name: true, studentNo: true },
      })
      if (!student) throw fieldError("studentId", "Choose a student.")
      const batch = await openBatchOrThrow(tx, input.batchId, input.courseId)
      const enrolment = await enrolInBatch(
        tx,
        ctx.tenantId,
        student.id,
        batch.id,
      )
      let invoice: string | null = null
      if (input.feePlanId) {
        const made = await createInvoiceFor(tx, ctx, {
          enrolmentId: enrolment.id,
          feePlanId: input.feePlanId,
          scheduleId: input.scheduleId,
        })
        invoice = made.number
      } else if (
        await tx.feePlan.count({
          where: { courseId: batch.courseId, active: true },
        })
      ) {
        throw fieldError("feePlanId", "Choose a fee plan for this course.")
      }
      return {
        id: enrolment.id,
        student: `${student.studentNo} ${student.name}`,
        batch: batch.code,
        invoice,
      }
    },
    raw,
  )
}
