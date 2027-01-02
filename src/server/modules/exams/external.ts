import "server-only"
import { z } from "zod"
import type { Currency, ExternalExamStatus } from "@/generated/prisma/enums"
import {
  externalCatalogue,
  type ExternalBody,
  type ExternalExam,
  type ExternalStatus,
} from "@/lib/exam-rules"
import { adminDelete, canAdminDelete } from "@/server/actions/admin-delete"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { requireExamDesk } from "./scope"

// External exams (IELTS, Cambridge, Goethe, PMI) booked through the institute,
// for students or walk-in candidates. Exam desk only.

const statusFromDb: Record<ExternalExamStatus, ExternalStatus> = {
  REGISTERED: "Registered",
  BOOKED: "Booked",
  SAT: "Sat",
  RESULT_RECEIVED: "Result received",
  CANCELLED: "Cancelled",
}
const statusToDb = Object.fromEntries(
  Object.entries(statusFromDb).map(([k, v]) => [v, k]),
) as Record<ExternalStatus, ExternalExamStatus>

const iso = (d: Date) => d.toISOString().slice(0, 10)

export type ExternalView = {
  rows: ExternalExam[]
  students: { id: string; name: string; studentNo: string }[]
  canEdit: boolean
  canDelete: boolean
}

export async function listExternal(ctx: Context): Promise<ExternalExam[]> {
  await requireExamDesk(ctx)
  const rows = await ctx.db.externalExam.findMany({
    orderBy: { createdAt: "desc" },
    include: { student: { select: { name: true, studentNo: true } } },
  })
  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId ?? undefined,
    studentNo: r.student?.studentNo,
    candidate: r.student?.name ?? r.candidateName ?? "",
    body: r.body as ExternalBody,
    exam: r.exam,
    testDate: r.testDate ? iso(r.testDate) : undefined,
    centre: r.centre ?? "",
    bookingRef: r.bookingRef ?? undefined,
    fee: Number(r.fee),
    currency: r.currency,
    status: statusFromDb[r.status],
    result: r.result ?? undefined,
  }))
}

export async function externalView(ctx: Context): Promise<ExternalView> {
  const [rows, students, canEdit, canDelete] = await Promise.all([
    listExternal(ctx),
    ctx.db.student.findMany({
      where: { status: { not: "WITHDRAWN" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, studentNo: true },
    }),
    canDo(ctx, "exams", "full"),
    canAdminDelete(ctx, "exams"),
  ])
  return { rows, students, canEdit, canDelete }
}

const bodies = Object.keys(externalCatalogue) as [
  ExternalBody,
  ...ExternalBody[],
]
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined)

export const externalSchema = z
  .object({
    id: z.string().optional(),
    studentId: optional(40),
    candidateName: optional(120),
    body: z.enum(bodies),
    exam: z.string().min(1),
    testDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .or(z.literal("").transform(() => undefined)),
    centre: z.string().trim().min(3, "Enter the test centre.").max(120),
    bookingRef: optional(40),
    fee: z.number().min(0, "The fee cannot be below 0."),
    currency: z.enum(["PKR", "SAR", "EUR"]),
  })
  .refine((v) => !!v.studentId !== !!v.candidateName, {
    message: "Choose a student or enter a walk-in name, not both.",
  })
  .refine((v) => externalCatalogue[v.body].includes(v.exam), {
    message: "Pick an exam from this body's list.",
  })

export function saveExternalFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: externalSchema,
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input, r: { id: string; created: boolean }) => ({
        action: r.created ? "create" : "update",
        module: "exams",
        recordType: "external_exam",
        recordId: r.id,
        summary: `${r.created ? "Registered" : "Updated"} ${input.exam} candidate`,
      }),
    },
    async ({ tx }, input) => {
      if (input.studentId) {
        const s = await tx.student.findFirst({
          where: { id: input.studentId },
          select: { id: true },
        })
        if (!s) throw new ActionError("This student no longer exists.")
      }
      const data = {
        studentId: input.studentId ?? null,
        candidateName: input.candidateName ?? null,
        body: input.body,
        exam: input.exam,
        testDate: input.testDate
          ? new Date(`${input.testDate}T00:00:00Z`)
          : null,
        centre: input.centre,
        bookingRef: input.bookingRef ?? null,
        fee: input.fee,
        currency: input.currency as Currency,
      }
      if (input.id) {
        const existing = await tx.externalExam.findFirst({
          where: { id: input.id },
          select: { status: true },
        })
        if (!existing) throw new ActionError("This record no longer exists.")
        if (existing.status === "CANCELLED")
          throw new ActionError("This registration was cancelled.")
        await tx.externalExam.update({ where: { id: input.id }, data })
        return { id: input.id, created: false }
      }
      const row = await tx.externalExam.create({
        data: {
          ...data,
          tenantId: ctx.tenantId,
          status: input.testDate ? "BOOKED" : "REGISTERED",
        },
      })
      return { id: row.id, created: true }
    },
    raw,
  )
}

const statuses = Object.keys(statusToDb) as [
  ExternalStatus,
  ...ExternalStatus[],
]

export const externalStatusSchema = z
  .object({
    id: z.string().min(1),
    status: z.enum(statuses),
    bookingRef: optional(40),
    result: optional(60),
  })
  .refine((v) => v.status !== "Result received" || !!v.result, {
    message: "Enter the result.",
  })

export function setExternalStatusFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: externalStatusSchema,
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: (input) => ({
        action: "update",
        module: "exams",
        recordType: "external_exam",
        recordId: input.id,
        summary: `External exam marked ${input.status.toLowerCase()}`,
      }),
    },
    async ({ tx }, input) => {
      const row = await tx.externalExam.findFirst({
        where: { id: input.id },
        select: { status: true, bookingRef: true },
      })
      if (!row) throw new ActionError("This record no longer exists.")
      if (row.status === "CANCELLED")
        throw new ActionError("This registration was cancelled.")
      await tx.externalExam.update({
        where: { id: input.id },
        data: {
          status: statusToDb[input.status],
          bookingRef: input.bookingRef ?? row.bookingRef,
          // Moved back (a result entered by mistake): the result goes too.
          result: input.status === "Result received" ? input.result : null,
        },
      })
      return { id: input.id }
    },
    raw,
  )
}

/** Deletes a registration made by mistake. */
export const deleteExternalFor = adminDelete(
  {
    module: "exams",
    permission: "exams",
    recordType: "external_exam",
    what: "External exam registration",
  },
  async ({ tx }, id) => {
    const row = await tx.externalExam.findFirst({
      where: { id },
      select: {
        exam: true,
        candidateName: true,
        student: { select: { name: true } },
      },
    })
    if (!row) throw new ActionError("This record no longer exists.")
    await tx.externalExam.delete({ where: { id } })
    return `${row.exam}, ${row.student?.name ?? row.candidateName ?? ""}`
  },
)
