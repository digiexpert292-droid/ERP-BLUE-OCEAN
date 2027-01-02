import "server-only"
import { z } from "zod"
import type { GradeRule, ResultStatus } from "@/lib/exam-rules"
import { campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo } from "@/server/guards/guards"
import { mayDo } from "@/server/modules/lms/scope"
import { resitStudentIds, resultStatusFromDb, unitNoOf } from "./exams"
import { gradeRulesFor } from "./grades"
import { assertExamWork, examScope } from "./scope"

// Exam marks: entered per exam for its candidates (students seated in the
// batch) while the unit's result sheet is missing, Draft or Returned.
// Coursework is the unit's approved unit-mark score from B4a (Call 3).

const seated = { status: { not: "CANCELLED" as const } }
const iso = (d: Date) => d.toISOString().slice(0, 10)

export type MarksRow = {
  studentId: string
  studentNo: string
  name: string
  /** Approved unit-mark score, or null until the unit's sheet is approved. */
  coursework: number | null
  marks: number | null
  absent: boolean
}

export type MarksSheet = {
  examId: string
  label: string
  date: string
  maxMarks: number
  weight: number
  sheetId: string | null
  sheetStatus: ResultStatus
  returnNote?: string
  courseworkReady: boolean
  rows: MarksRow[]
}

export type MarksEntry = {
  sheets: MarksSheet[]
  rules: GradeRule[]
  /** Whether the viewer may enter marks (full access or the trainer switch). */
  canEnter: boolean
  /** Whether the viewer's sends are approved straight away. */
  approvesOwn: boolean
}

/** Coursework scores of a unit, when its unit-mark sheet is approved. */
export async function courseworkFor(
  db: Context["db"] | TenantTx,
  batchId: string,
  unit: string,
): Promise<Map<string, number> | null> {
  const sheet = await db.unitMarkSheet.findFirst({
    where: { batchId, unit, status: "APPROVED" },
    include: { marks: { select: { studentId: true, score: true } } },
  })
  return (
    sheet &&
    new Map(
      sheet.marks.flatMap((m) =>
        m.score === null ? [] : [[m.studentId, m.score] as const],
      ),
    )
  )
}

/**
 * Who sits an exam: the batch's students holding a place; on a resit only
 * those who have not passed the unit yet.
 */
export async function candidatesOf(
  db: Context["db"] | TenantTx,
  e: { batchId: string; unit: string; attempt: number },
) {
  const rows = await db.enrolment.findMany({
    where: {
      ...seated,
      batchId: e.batchId,
      ...(e.attempt > 1
        ? { studentId: { in: await resitStudentIds(db, e) } }
        : {}),
    },
    orderBy: { student: { name: "asc" } },
    select: { student: { select: { id: true, name: true, studentNo: true } } },
  })
  return rows.map((r) => r.student)
}

/** Every exam in scope that has been sat (dated today or earlier, not cancelled). */
export async function examMarkSheets(ctx: Context): Promise<MarksEntry> {
  const scope = await examScope(ctx)
  const exams = await ctx.db.exam.findMany({
    where: {
      status: { not: "CANCELLED" },
      date: { lte: new Date(`${campusToday()}T00:00:00Z`) },
      ...(scope ? { batchId: { in: scope } } : {}),
    },
    orderBy: [{ date: "desc" }, { startTime: "desc" }],
    include: {
      batch: { select: { code: true, course: { select: { units: true } } } },
      marks: true,
    },
  })
  const sheets = await Promise.all(
    exams.map(async (e): Promise<MarksSheet> => {
      const [candidates, coursework, sheet] = await Promise.all([
        candidatesOf(ctx.db, e),
        courseworkFor(ctx.db, e.batchId, e.unit),
        ctx.db.resultSheet.findFirst({
          where: { batchId: e.batchId, unit: e.unit, attempt: e.attempt },
          select: { id: true, status: true, returnNote: true },
        }),
      ])
      const markOf = new Map(e.marks.map((m) => [m.studentId, m]))
      return {
        examId: e.id,
        label: `${e.batch.code} · Unit ${unitNoOf(e.batch.course.units, e.unit)}: ${e.unit}${e.attempt > 1 ? " (resit)" : ""}`,
        date: iso(e.date),
        maxMarks: e.maxMarks,
        weight: e.weight,
        sheetId: sheet?.id ?? null,
        sheetStatus: sheet ? resultStatusFromDb[sheet.status] : "Draft",
        returnNote: sheet?.returnNote ?? undefined,
        courseworkReady: coursework !== null,
        rows: candidates.map((s) => {
          const m = markOf.get(s.id)
          return {
            studentId: s.id,
            studentNo: s.studentNo,
            name: s.name,
            coursework: coursework?.get(s.id) ?? null,
            marks: m?.marks != null ? Number(m.marks) : null,
            absent: m?.absent ?? false,
          }
        }),
      }
    }),
  )
  return {
    sheets,
    rules: await gradeRulesFor(ctx.db),
    canEnter: await mayDoExams(ctx),
    approvesOwn: await canDo(ctx, "exams", "full"),
  }
}

async function mayDoExams(ctx: Context): Promise<boolean> {
  if (await canDo(ctx, "exams", "full")) return true
  return ctx.viewer?.role === "trainer" && mayDo(ctx, "marks.edit")
}

// ---------- Saves ----------

export const marksSchema = z.object({
  examId: z.string().min(1),
  rows: z
    .array(
      z.object({
        studentId: z.string().min(1),
        marks: z.number().min(0, "Marks cannot be below 0.").nullable(),
        absent: z.boolean(),
      }),
    )
    .max(500),
})

type MarksInput = z.infer<typeof marksSchema>

/** Writes the marks of an open exam; returns the exam for the caller. */
export async function writeExamMarks(
  tx: TenantTx,
  ctx: Context,
  input: MarksInput,
) {
  const exam = await tx.exam.findFirst({
    where: { id: input.examId },
    include: { batch: { select: { code: true } } },
  })
  if (!exam) throw new ActionError("This exam no longer exists.")
  await assertExamWork(ctx, exam.batchId, "marks.edit")
  if (exam.status === "CANCELLED")
    throw new ActionError("This exam was cancelled.")
  if (iso(exam.date) > campusToday())
    throw new ActionError("Marks open on the day of the exam.")
  const sheet = await tx.resultSheet.findFirst({
    where: { batchId: exam.batchId, unit: exam.unit, attempt: exam.attempt },
    select: { status: true },
  })
  if (sheet && sheet.status !== "DRAFT" && sheet.status !== "RETURNED")
    throw new ActionError(
      "These results have been sent; marks are locked until they are returned.",
    )
  const candidates = new Set((await candidatesOf(tx, exam)).map((s) => s.id))
  for (const r of input.rows) {
    if (!candidates.has(r.studentId))
      throw new ActionError(
        "Marks can only be entered for this batch's students.",
      )
    if (r.marks !== null && r.marks > exam.maxMarks)
      throw new ActionError(`Marks go up to ${exam.maxMarks}.`)
  }
  for (const r of input.rows) {
    const data = {
      marks: r.absent ? null : r.marks,
      absent: r.absent,
      enteredById: ctx.viewer!.membershipId,
    }
    const existing = await tx.examMark.findFirst({
      where: { examId: exam.id, studentId: r.studentId },
    })
    if (existing)
      await tx.examMark.update({
        where: {
          examId_studentId: { examId: exam.id, studentId: r.studentId },
        },
        data,
      })
    else
      await tx.examMark.create({
        data: {
          ...data,
          tenantId: ctx.tenantId,
          examId: exam.id,
          studentId: r.studentId,
        },
      })
  }
  if (exam.status === "SCHEDULED")
    await tx.exam.update({
      where: { id: exam.id },
      data: { status: "MARKING" },
    })
  return exam
}

export function saveExamMarksFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: marksSchema,
      module: "exams",
      permission: { module: "exams", level: "view" },
      audit: (input, r: { title: string }) => ({
        action: "update",
        module: "exams",
        recordType: "exam_marks",
        recordId: input.examId,
        summary: `Saved exam marks for ${r.title} (${input.rows.length} students)`,
      }),
    },
    async ({ tx }, input) => {
      const exam = await writeExamMarks(tx, ctx, input)
      return { title: `${exam.batch.code} ${exam.title}` }
    },
    raw,
  )
}
