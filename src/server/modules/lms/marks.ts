import "server-only"
import { z } from "zod"
import type { MarksStatus as DbMarksStatus } from "@/generated/prisma/enums"
import { gradeFor, type MarksStatus, type UnitGrade } from "@/lib/lms-rules"
import { campusClock } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo, requirePermission } from "@/server/guards/guards"
import {
  notifyMarksReviewed,
  notifyMarksSent,
} from "@/server/modules/comms/learning-notices"
import { syncGradeItem } from "./gradebook"
import { assertBatchWork, assessmentScope, mayDo } from "./scope"

// Unit marks: one sheet per batch and unit, a score out of 100 and feedback
// per student. A trainer saves drafts and sends the sheet to the coordinator,
// who approves it or returns it with a note (Call 6). A sent or approved
// sheet is locked; returning reopens it. Sheets entered by full-access staff
// are approved when sent.

const seated = { status: { not: "CANCELLED" as const } }

const statusFromDb: Record<DbMarksStatus, MarksStatus> = {
  DRAFT: "Draft",
  SENT_FOR_APPROVAL: "Sent for approval",
  APPROVED: "Approved",
  RETURNED: "Returned",
}

/** Statuses in which marks may be entered. */
const OPEN: DbMarksStatus[] = ["DRAFT", "RETURNED"]

export type MarkRow = {
  studentId: string
  name: string
  studentNo: string
  score: number | null
  feedback: string
  grade?: UnitGrade
}

export type MarkSheet = {
  /** Absent until marks are first saved. */
  id?: string
  batchId: string
  batch: string
  unit: string
  status: MarksStatus
  updated?: string
  /** The coordinator's note on a returned sheet. */
  note?: string
  /** Who entered the marks. */
  by?: string
  rows: MarkRow[]
  canEdit: boolean
  /** The batch has finished; its marks stay on the list, after the others. */
  finished: boolean
}

/** Names of the staff members with these user ids. */
async function staffNames(db: Context["db"], ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))]
  if (!wanted.length) return new Map<string, string>()
  const rows = await db.user.findMany({
    where: { id: { in: wanted } },
    select: { id: true, name: true },
  })
  return new Map(rows.map((u) => [u.id, u.name]))
}

/** Every unit sheet of the batches matching `where`, saved or not. */
async function sheetsFor(
  ctx: Context,
  where: { id?: string | { in: string[] } },
  unit?: string,
): Promise<MarkSheet[]> {
  const [batches, mayEnter] = await Promise.all([
    ctx.db.batch.findMany({
      where,
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        status: true,
        course: { select: { units: true } },
        enrolments: {
          where: seated,
          select: {
            student: { select: { id: true, name: true, studentNo: true } },
          },
          orderBy: { student: { name: "asc" } },
        },
        markSheets: {
          where: unit ? { unit } : {},
          include: { marks: true },
        },
      },
    }),
    mayDo(ctx, "marks.edit"),
  ])
  const names = await staffNames(
    ctx.db,
    batches.flatMap((b) => b.markSheets.map((s) => s.enteredById)),
  )
  // Finished batches come last.
  const order = [
    ...batches.filter((b) => b.status !== "COMPLETED"),
    ...batches.filter((b) => b.status === "COMPLETED"),
  ]
  return order.flatMap((b) =>
    (b.course.units as string[])
      .filter((u) => !unit || u === unit)
      .map((u) => {
        const sheet = b.markSheets.find((s) => s.unit === u)
        const status = sheet?.status ?? "DRAFT"
        return {
          id: sheet?.id,
          batchId: b.id,
          batch: b.code,
          unit: u,
          status: statusFromDb[status],
          updated: sheet ? campusClock(sheet.updatedAt).date : undefined,
          note: sheet?.reviewNote ?? undefined,
          by: sheet?.enteredById ? names.get(sheet.enteredById) : undefined,
          rows: b.enrolments.map(({ student }) => {
            const mark = sheet?.marks.find((m) => m.studentId === student.id)
            return {
              studentId: student.id,
              name: student.name,
              studentNo: student.studentNo,
              score: mark?.score ?? null,
              feedback: mark?.feedback ?? "",
              grade: mark?.score != null ? gradeFor(mark.score) : undefined,
            }
          }),
          canEdit: mayEnter && OPEN.includes(status),
          finished: b.status === "COMPLETED",
        }
      }),
  )
}

/** Unit sheets of the batches the viewer marks. */
export async function markSheets(ctx: Context): Promise<MarkSheet[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return []
  return sheetsFor(ctx, scope ? { id: { in: scope } } : {})
}

/** One batch's sheet for a unit: students with score, feedback and grade. */
export async function markSheet(
  ctx: Context,
  key: { batchId: string; unit: string },
): Promise<MarkSheet | null> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.includes(key.batchId)) return null
  const [sheet] = await sheetsFor(ctx, { id: key.batchId }, key.unit)
  return sheet ?? null
}

export type MarksApproval = {
  id: string
  batch: string
  unit: string
  by: string
  date: string
  students: number
  rows: { name: string; score: number; grade: UnitGrade; feedback: string }[]
}

/** Sheets waiting for the coordinator (full access only). */
export async function marksApprovals(ctx: Context): Promise<MarksApproval[]> {
  if (!(await canDo(ctx, "assessments", "full"))) return []
  const rows = await ctx.db.unitMarkSheet.findMany({
    where: { status: "SENT_FOR_APPROVAL" },
    orderBy: { updatedAt: "asc" },
    include: {
      batch: {
        select: {
          code: true,
          enrolments: { where: seated, select: { studentId: true } },
        },
      },
      marks: {
        where: { score: { not: null } },
        include: { student: { select: { name: true } } },
        orderBy: { student: { name: "asc" } },
      },
    },
  })
  const names = await staffNames(
    ctx.db,
    rows.map((s) => s.enteredById),
  )
  return rows.map((s) => {
    // Marks of a student who left stay on the sheet but are not reviewed.
    const here = new Set(s.batch.enrolments.map((e) => e.studentId))
    const marks = s.marks.filter((m) => here.has(m.studentId))
    return {
      id: s.id,
      batch: s.batch.code,
      unit: s.unit,
      by: (s.enteredById && names.get(s.enteredById)) || "Staff",
      date: campusClock(s.updatedAt).date,
      students: marks.length,
      rows: marks.map((m) => ({
        name: m.student.name,
        score: m.score!,
        grade: gradeFor(m.score!),
        feedback: m.feedback ?? "",
      })),
    }
  })
}

export type ApprovedSheet = {
  id: string
  batch: string
  unit: string
  by: string
  date: string
}

/** Approved sheets, newest first, which full access may reopen. */
export async function approvedSheets(ctx: Context): Promise<ApprovedSheet[]> {
  if (!(await canDo(ctx, "assessments", "full"))) return []
  const rows = await ctx.db.unitMarkSheet.findMany({
    where: { status: "APPROVED" },
    orderBy: { updatedAt: "desc" },
    take: 200,
    include: { batch: { select: { code: true } } },
  })
  const names = await staffNames(
    ctx.db,
    rows.map((s) => s.enteredById),
  )
  return rows.map((s) => ({
    id: s.id,
    batch: s.batch.code,
    unit: s.unit,
    by: (s.enteredById && names.get(s.enteredById)) || "Staff",
    date: campusClock(s.updatedAt).date,
  }))
}

// ---------- Saves ----------

const marksSchema = z.object({
  batchId: z.string().min(1),
  unit: z.string().trim().min(1).max(160),
  rows: z
    .array(
      z.object({
        studentId: z.string().min(1),
        score: z
          .number()
          .int("Use whole marks.")
          .min(0, "Marks cannot be below 0.")
          .max(100, "Marks are out of 100.")
          .nullable(),
        feedback: z.string().trim().max(2000).default(""),
      }),
    )
    .max(500),
})

type MarksInput = z.infer<typeof marksSchema>

/** Writes the sheet's marks; returns the sheet id. */
async function writeMarks(
  tx: TenantTx,
  ctx: Context,
  input: MarksInput,
): Promise<{ id: string; batch: string; status: DbMarksStatus }> {
  await assertBatchWork(ctx, input.batchId, "marks.edit")
  const batch = await tx.batch.findFirst({
    where: { id: input.batchId },
    select: { code: true, course: { select: { units: true } } },
  })
  if (!batch) throw new ActionError("This batch no longer exists.")
  if (!(batch.course.units as string[]).includes(input.unit))
    throw new ActionError("This unit is not on the batch's course.")
  const ids = input.rows.map((r) => r.studentId)
  if (new Set(ids).size !== ids.length)
    throw new ActionError("A student is listed twice.")
  const seatedCount = await tx.enrolment.count({
    where: { ...seated, batchId: input.batchId, studentId: { in: ids } },
  })
  if (seatedCount !== ids.length)
    throw new ActionError("Marks can only go to students on this batch.")

  const key = { batchId: input.batchId, unit: input.unit }
  const existing = await tx.unitMarkSheet.findFirst({ where: key })
  if (existing && !OPEN.includes(existing.status))
    throw new ActionError(
      existing.status === "APPROVED"
        ? "These marks are approved; ask the coordinator to reopen them."
        : "These marks are waiting for approval and cannot change.",
    )
  const sheet =
    existing ??
    (await tx.unitMarkSheet.create({
      data: { ...key, tenantId: ctx.tenantId },
    }))
  // Only the students on the form: marks of someone who left the batch stay.
  await tx.unitMark.deleteMany({
    where: { sheetId: sheet.id, studentId: { in: ids } },
  })
  const filled = input.rows.filter((r) => r.score !== null || r.feedback)
  if (filled.length)
    await tx.unitMark.createMany({
      data: filled.map((r) => ({
        tenantId: ctx.tenantId,
        sheetId: sheet.id,
        studentId: r.studentId,
        score: r.score,
        feedback: r.feedback || null,
      })),
    })
  await tx.unitMarkSheet.update({
    where: { id: sheet.id },
    data: { enteredById: ctx.viewer!.membershipId },
  })
  return { id: sheet.id, batch: batch.code, status: sheet.status }
}

/** Saves a draft. A returned sheet stays returned, with its note. */
export function saveMarksFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: marksSchema,
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { id: string; batch: string }) => ({
        action: "update",
        module: "assessments",
        recordType: "unit_marks",
        recordId: r.id,
        summary: `Saved ${input.unit} marks for ${r.batch} (draft)`,
      }),
    },
    async ({ tx }, input) => {
      const r = await writeMarks(tx, ctx, input)
      return { id: r.id, batch: r.batch }
    },
    raw,
  )
}

/**
 * Saves and sends the sheet: to the coordinator for a trainer, approved
 * straight away for full-access staff. Every student needs a mark.
 */
export async function sendMarksFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: marksSchema,
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (
        input,
        r: { id: string; batch: string; status: MarksStatus },
      ) => ({
        action: "update",
        module: "assessments",
        recordType: "unit_marks",
        recordId: r.id,
        summary: `${r.status === "Approved" ? "Entered and approved" : "Sent for approval"} ${input.unit} marks for ${r.batch}`,
      }),
    },
    async ({ tx }, input) => {
      const r = await writeMarks(tx, ctx, input)
      const enrolled = await tx.enrolment.count({
        where: { ...seated, batchId: input.batchId },
      })
      const marked = input.rows.filter((x) => x.score !== null).length
      if (marked < enrolled)
        throw new ActionError(
          `${enrolled - marked} student(s) still need a mark before sending.`,
        )
      const status: DbMarksStatus = (await canDo(ctx, "assessments", "full"))
        ? "APPROVED"
        : "SENT_FOR_APPROVAL"
      await tx.unitMarkSheet.update({
        where: { id: r.id },
        data: { status, reviewNote: null },
      })
      await syncGradeItem(tx, { kind: "UNIT_MARKS", sourceId: r.id })
      return { id: r.id, batch: r.batch, status: statusFromDb[status] }
    },
    raw,
  )
  if (result.ok && result.data.status === "Sent for approval")
    await notifyMarksSent(ctx, result.data.id)
  return result
}

const reviewAudit =
  (verb: string) =>
  (input: { sheetId: string }, r: { unit: string; batch: string }) => ({
    action: "update" as const,
    module: "assessments" as const,
    recordType: "unit_marks",
    recordId: input.sheetId,
    summary: `${verb} ${r.unit} marks for ${r.batch}`,
  })

/** The coordinator approves a sent sheet (Call 6). */
export async function approveMarksFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({ sheetId: z.string().min(1) }),
      module: "assessments",
      permission: { module: "assessments", level: "full" },
      audit: reviewAudit("Approved"),
    },
    async ({ tx }, input) => {
      const s = await tx.unitMarkSheet.findFirst({
        where: { id: input.sheetId },
        include: { batch: { select: { code: true } } },
      })
      if (!s) throw new ActionError("These marks no longer exist.")
      if (s.status !== "SENT_FOR_APPROVAL")
        throw new ActionError("Only marks sent for approval can be approved.")
      await tx.unitMarkSheet.update({
        where: { id: s.id },
        data: { status: "APPROVED", reviewNote: null },
      })
      await syncGradeItem(tx, { kind: "UNIT_MARKS", sourceId: s.id })
      return { id: s.id, unit: s.unit, batch: s.batch.code }
    },
    raw,
  )
  if (result.ok) await notifyMarksReviewed(ctx, result.data.id)
  return result
}

/** The coordinator returns a sent sheet, or reopens an approved one, with a note. */
export async function returnMarksFor(ctx: Context, raw: unknown) {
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
      module: "assessments",
      permission: { module: "assessments", level: "full" },
      audit: reviewAudit("Returned"),
    },
    async ({ tx }, input) => {
      const s = await tx.unitMarkSheet.findFirst({
        where: { id: input.sheetId },
        include: { batch: { select: { code: true } } },
      })
      if (!s) throw new ActionError("These marks no longer exist.")
      if (s.status !== "SENT_FOR_APPROVAL" && s.status !== "APPROVED")
        throw new ActionError("These marks are already open for changes.")
      await tx.unitMarkSheet.update({
        where: { id: s.id },
        data: { status: "RETURNED", reviewNote: input.note },
      })
      // A reopened sheet leaves the gradebook until it is approved again.
      await syncGradeItem(tx, { kind: "UNIT_MARKS", sourceId: s.id })
      return { id: s.id, unit: s.unit, batch: s.batch.code }
    },
    raw,
  )
  if (result.ok) await notifyMarksReviewed(ctx, result.data.id)
  return result
}
