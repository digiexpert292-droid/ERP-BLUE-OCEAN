import "server-only"
import { z } from "zod"
import type { ResultStatus as DbResultStatus } from "@/generated/prisma/enums"
import {
  finalScore,
  gradeFor,
  type GradeRule,
  type ResultStatus,
} from "@/lib/exam-rules"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo } from "@/server/guards/guards"
import {
  notifyResultsReviewed,
  notifyResultsSent,
} from "@/server/modules/comms/exam-notices"
import { notifyResultsPublished } from "@/server/modules/comms/notifications"
import { trainerSwitchOn, taughtBatchIds } from "@/server/modules/lms/scope"
import { resitStudentIds, resultStatusFromDb, unitNoOf } from "./exams"
import { gradeRulesFor } from "./grades"
import {
  candidatesOf,
  courseworkFor,
  marksSchema,
  writeExamMarks,
} from "./marks"
import { examScope } from "./scope"

// Unit result sheets (Call 4): sending builds the sheet from coursework and
// exam marks; a trainer's sheet waits for the coordinator, a desk user's is
// approved straight away. Publishing shows it to students and freezes it.

const round2 = (n: number) => Math.round(n * 100) / 100
const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : undefined)

/** Credits per unit: the course's credits spread over its units. */
export const unitCreditsOf = (credits: number, units: unknown) =>
  Math.round(credits / Math.max(1, (units as string[]).length))

// ---------- Send ----------

/**
 * Saves the marks, then sends the unit's result sheet: every candidate needs
 * a mark or "absent", and the unit's coursework must be approved.
 */
export async function sendResultsFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: marksSchema,
      module: "exams",
      permission: { module: "exams", level: "view" },
      audit: (
        input,
        r: { id: string; title: string; status: ResultStatus },
      ) => ({
        action: "update",
        module: "exams",
        recordType: "result_sheet",
        recordId: r.id,
        summary: `${r.status === "Approved" ? "Entered and approved" : "Sent for approval"} results for ${r.title}`,
      }),
    },
    async ({ tx }, input) => {
      const exam = await writeExamMarks(tx, ctx, input)
      const [candidates, coursework, rules, marks, batch] = await Promise.all([
        candidatesOf(tx, exam),
        courseworkFor(tx, exam.batchId, exam.unit),
        gradeRulesFor(tx),
        tx.examMark.findMany({ where: { examId: exam.id } }),
        tx.batch.findFirstOrThrow({
          where: { id: exam.batchId },
          select: { course: { select: { credits: true, units: true } } },
        }),
      ])
      if (!coursework)
        throw new ActionError(
          `Approve the ${exam.unit} unit marks (coursework) before sending results.`,
        )
      const markOf = new Map(marks.map((m) => [m.studentId, m]))
      const missing = candidates.filter((s) => {
        const m = markOf.get(s.id)
        return !m || (m.marks === null && !m.absent)
      })
      if (missing.length)
        throw new ActionError(
          `${missing.length} student(s) still need marks or "absent".`,
        )
      const noCoursework = candidates.filter((s) => !coursework.has(s.id))
      if (noCoursework.length)
        throw new ActionError(
          `${noCoursework.length} student(s) have no coursework mark.`,
        )

      const status: DbResultStatus = (await canDo(ctx, "exams", "full"))
        ? "APPROVED"
        : "PENDING_APPROVAL"
      const found = await tx.resultSheet.findFirst({
        where: {
          batchId: exam.batchId,
          unit: exam.unit,
          attempt: exam.attempt,
        },
      })
      const sheetData = {
        status,
        submittedById: ctx.viewer!.membershipId,
        publishedAt: null,
        returnNote: null,
        ...(status === "APPROVED"
          ? { approvedById: ctx.viewer!.membershipId, approvedAt: new Date() }
          : { approvedById: null, approvedAt: null }),
      }
      const sheet = found
        ? await tx.resultSheet.update({
            where: { id: found.id },
            data: sheetData,
          })
        : await tx.resultSheet.create({
            data: {
              ...sheetData,
              tenantId: ctx.tenantId,
              batchId: exam.batchId,
              unit: exam.unit,
              attempt: exam.attempt,
            },
          })
      const credits = unitCreditsOf(batch.course.credits, batch.course.units)
      await tx.result.deleteMany({ where: { sheetId: sheet.id } })
      await tx.result.createMany({
        data: candidates.map((s) => {
          const m = markOf.get(s.id)!
          const examPct =
            m.marks === null
              ? null
              : round2((Number(m.marks) / exam.maxMarks) * 100)
          const cw = coursework.get(s.id)!
          const final = finalScore(cw, examPct, exam.weight)
          const band = gradeFor(final, rules)
          return {
            tenantId: ctx.tenantId,
            sheetId: sheet.id,
            studentId: s.id,
            coursework: cw,
            exam: examPct,
            final,
            grade: band.grade,
            passing: band.passing,
            credits,
          }
        }),
      })
      await tx.exam.update({
        where: { id: exam.id },
        data: { status: status === "APPROVED" ? "APPROVED" : "SUBMITTED" },
      })
      return {
        id: sheet.id,
        title: `${exam.batch.code} ${exam.title}`,
        status: resultStatusFromDb[status],
      }
    },
    raw,
  )
  if (result.ok && result.data.status === "Pending approval")
    await notifyResultsSent(ctx, result.data.id)
  return result
}

// ---------- Review and publish ----------

async function sheetOrThrow(tx: TenantTx, sheetId: string) {
  const s = await tx.resultSheet.findFirst({
    where: { id: sheetId },
    include: { batch: { select: { code: true } } },
  })
  if (!s) throw new ActionError("This result sheet no longer exists.")
  return s
}

const reviewAudit =
  (verb: string) => (input: { sheetId: string }, r: { title: string }) => ({
    action: "update" as const,
    module: "exams" as const,
    recordType: "result_sheet",
    recordId: input.sheetId,
    summary: `${verb} results for ${r.title}`,
  })

/** Sets the status of the sheet's exam (not cancelled) for the batch and unit. */
async function setExamStatus(
  tx: TenantTx,
  s: { batchId: string; unit: string; attempt: number },
  status: "MARKING" | "APPROVED",
) {
  await tx.exam.updateMany({
    where: {
      batchId: s.batchId,
      unit: s.unit,
      attempt: s.attempt,
      status: { not: "CANCELLED" },
    },
    data: { status },
  })
}

export async function approveResultsFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({ sheetId: z.string().min(1) }),
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: reviewAudit("Approved"),
    },
    async ({ tx }, input) => {
      const s = await sheetOrThrow(tx, input.sheetId)
      if (s.status !== "PENDING_APPROVAL")
        throw new ActionError(
          "Only results waiting for approval can be approved.",
        )
      await tx.resultSheet.update({
        where: { id: s.id },
        data: {
          status: "APPROVED",
          approvedById: ctx.viewer!.membershipId,
          approvedAt: new Date(),
          returnNote: null,
        },
      })
      await setExamStatus(tx, s, "APPROVED")
      return { id: s.id, title: `${s.batch.code} ${s.unit}` }
    },
    raw,
  )
  if (result.ok) await notifyResultsReviewed(ctx, result.data.id)
  return result
}

/**
 * Sends a sheet back for changes. A published one can be taken back too, to
 * correct a mistake: students stop seeing it until it is published again.
 */
export async function returnResultsFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        sheetId: z.string().min(1),
        note: z
          .string()
          .trim()
          .min(5, "Say what needs to change.")
          .max(255, "Keep the note under 255 characters."),
      }),
      module: "exams",
      permission: { module: "exams", level: "full" },
      audit: reviewAudit("Returned"),
    },
    async ({ tx }, input) => {
      const s = await sheetOrThrow(tx, input.sheetId)
      if (s.status === "DRAFT" || s.status === "RETURNED")
        throw new ActionError("These results are already open for changes.")
      if (s.status === "PUBLISHED") {
        const resit = await tx.exam.count({
          where: {
            batchId: s.batchId,
            unit: s.unit,
            attempt: { gt: s.attempt },
            status: { not: "CANCELLED" },
          },
        })
        if (resit)
          throw new ActionError(
            "A resit was planned from these results. Cancel it first.",
          )
      }
      await tx.resultSheet.update({
        where: { id: s.id },
        data: {
          status: "RETURNED",
          returnNote: input.note,
          publishedAt: null,
        },
      })
      await setExamStatus(tx, s, "MARKING")
      return { id: s.id, title: `${s.batch.code} ${s.unit}` }
    },
    raw,
  )
  if (result.ok) await notifyResultsReviewed(ctx, result.data.id)
  return result
}

/** Whether the viewer may publish this batch's results. */
async function mayPublish(ctx: Context, batchId: string): Promise<boolean> {
  if (await canDo(ctx, "exams", "full")) return true
  return (
    ctx.viewer?.role === "trainer" &&
    (await taughtBatchIds(ctx)).includes(batchId) &&
    (await trainerSwitchOn(ctx, "results.publish"))
  )
}

export async function publishResultsFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({ sheetId: z.string().min(1) }),
      module: "exams",
      permission: { module: "exams", level: "view" },
      audit: reviewAudit("Published"),
    },
    async ({ tx }, input) => {
      const s = await sheetOrThrow(tx, input.sheetId)
      if (!(await mayPublish(ctx, s.batchId)))
        throw new ActionError("You cannot publish these results.")
      if (s.status !== "APPROVED")
        throw new ActionError("Only approved results can be published.")
      await tx.resultSheet.update({
        where: { id: s.id },
        data: { status: "PUBLISHED", publishedAt: new Date() },
      })
      return { id: s.id, title: `${s.batch.code} ${s.unit}` }
    },
    raw,
  )
  if (result.ok) await notifyResultsPublished(ctx, result.data.id)
  return result
}

// ---------- Reads ----------

export type SheetCard = {
  id: string
  batch: string
  unit: string
  unitNo: number
  status: ResultStatus
  /** 1 is the first sitting; more is a resit. */
  attempt: number
  submittedBy: string
  updated: string
  students: number
  passRate: number
  average: number
}

export async function resultSheetCards(ctx: Context): Promise<SheetCard[]> {
  const scope = await examScope(ctx)
  const sheets = await ctx.db.resultSheet.findMany({
    where: scope ? { batchId: { in: scope } } : {},
    include: {
      batch: { select: { code: true, course: { select: { units: true } } } },
      submittedBy: { select: { name: true } },
      results: { select: { final: true, passing: true } },
    },
  })
  return sheets
    .map((s) => {
      const n = s.results.length
      return {
        id: s.id,
        batch: s.batch.code,
        unit: s.unit,
        unitNo: unitNoOf(s.batch.course.units, s.unit),
        status: resultStatusFromDb[s.status],
        attempt: s.attempt,
        submittedBy: s.submittedBy?.name ?? "—",
        updated: fmt(s.publishedAt) ?? fmt(s.approvedAt) ?? "",
        students: n,
        passRate: n
          ? Math.round((100 * s.results.filter((r) => r.passing).length) / n)
          : 0,
        average: n
          ? Math.round(s.results.reduce((t, r) => t + Number(r.final), 0) / n)
          : 0,
      }
    })
    .sort(
      (a, b) =>
        a.batch.localeCompare(b.batch) ||
        a.unitNo - b.unitNo ||
        a.attempt - b.attempt,
    )
}

export type SheetRow = {
  studentId: string
  studentNo: string
  name: string
  coursework: number
  exam: number | null
  final: number
  grade: string
  passing: boolean
}

export type SheetView = SheetCard & {
  batchId: string
  /** Students who can be given a resit now (published, none planned yet). */
  resitFor: number
  course: string
  examId: string | null
  weight: number | null
  returnNote?: string
  approvedBy?: string
  publishedOn?: string
  rows: SheetRow[]
  rules: GradeRule[]
  canReview: boolean
  canPublish: boolean
}

export async function resultSheet(
  ctx: Context,
  id: string,
): Promise<SheetView | null> {
  const scope = await examScope(ctx)
  const s = await ctx.db.resultSheet.findFirst({
    where: { id, ...(scope ? { batchId: { in: scope } } : {}) },
    include: {
      batch: {
        select: {
          code: true,
          course: { select: { name: true, units: true } },
        },
      },
      submittedBy: { select: { name: true } },
      approvedBy: { select: { name: true } },
      results: {
        orderBy: { student: { name: "asc" } },
        include: { student: { select: { name: true, studentNo: true } } },
      },
    },
  })
  if (!s) return null
  const [rules, exam, later] = await Promise.all([
    gradeRulesFor(ctx.db),
    ctx.db.exam.findFirst({
      where: {
        batchId: s.batchId,
        unit: s.unit,
        attempt: s.attempt,
        status: { not: "CANCELLED" },
      },
      select: { id: true, weight: true },
    }),
    ctx.db.exam.count({
      where: {
        batchId: s.batchId,
        unit: s.unit,
        attempt: { gt: s.attempt },
        status: { not: "CANCELLED" },
      },
    }),
  ])
  const card = (await resultSheetCards(ctx)).find((c) => c.id === s.id)!
  return {
    ...card,
    batchId: s.batchId,
    resitFor:
      s.status === "PUBLISHED" && !later
        ? (await resitStudentIds(ctx.db, { ...s, attempt: s.attempt + 1 }))
            .length
        : 0,
    course: s.batch.course.name,
    examId: exam?.id ?? null,
    weight: exam?.weight ?? null,
    returnNote: s.returnNote ?? undefined,
    approvedBy: s.approvedBy?.name,
    publishedOn: fmt(s.publishedAt),
    rows: s.results.map((r) => ({
      studentId: r.studentId,
      studentNo: r.student.studentNo,
      name: r.student.name,
      coursework: Number(r.coursework),
      exam: r.exam === null ? null : Number(r.exam),
      final: Number(r.final),
      grade: r.grade,
      passing: r.passing,
    })),
    rules,
    canReview: await canDo(ctx, "exams", "full"),
    canPublish: await mayPublish(ctx, s.batchId),
  }
}

/** Result sheets waiting for the desk's approval (dashboards and the inbox). */
export async function deskExams(
  ctx: Context,
): Promise<{ label: string; count: number; href: string }[]> {
  if (!(await canDo(ctx, "exams", "full"))) return []
  const count = await ctx.db.resultSheet.count({
    where: { status: "PENDING_APPROVAL" },
  })
  return [{ label: "Result sheets", count, href: "/admin/exams/results" }]
}
