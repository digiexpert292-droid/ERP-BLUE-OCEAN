import "server-only"
import { z } from "zod"
import {
  afterLatePenalty,
  rubricMarks,
  type AssignmentStatus,
  type SubmissionStatus,
} from "@/lib/lms-rules"
import { campusClock } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, requirePermission } from "@/server/guards/guards"
import { parseKey } from "@/server/storage/rules"
import { deleteFile, FileRefused, uploadFile } from "@/server/storage/storage"
import { notifyWorkMarked } from "@/server/modules/comms/learning-notices"
import { rubricFromDb } from "./assignments"
import { syncGradeItem } from "./gradebook"
import { assertBatchWork, assessmentScope, currentStudent } from "./scope"

// Students hand in one file per assignment and may replace it until it is
// marked; trainers and desk staff mark it, by hand or with the rubric, and a
// late penalty comes off the marks given.

const statusOf = (a: { status: string }): AssignmentStatus =>
  a.status === "CLOSED" ? "Closed" : "Published"

function submissionStatus(
  s: { marks: number | null; isLate: boolean } | undefined,
): SubmissionStatus {
  if (!s) return "Not submitted"
  if (s.marks != null) return "Marked"
  return s.isLate ? "Late" : "Submitted"
}

// ---------- Student reads ----------

export type MyAssignment = {
  id: string
  title: string
  unit: string
  due: string
  maxMarks: number
  status: AssignmentStatus
  submission: SubmissionStatus
  marks?: number
}

/** Published and closed assignments of the student's batches. */
export async function myAssignments(ctx: Context): Promise<MyAssignment[]> {
  await requirePermission(ctx, "assessments", "view")
  const student = await currentStudent(ctx.db, ctx)
  if (!student?.batchIds.length) return []
  const rows = await ctx.db.assignment.findMany({
    where: {
      batchId: { in: student.batchIds },
      status: { in: ["PUBLISHED", "CLOSED"] },
    },
    orderBy: { dueAt: "asc" },
    include: {
      submissions: {
        where: { studentId: student.id },
        select: { marks: true, isLate: true },
      },
    },
  })
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    unit: a.unit,
    due: campusClock(a.dueAt).date,
    maxMarks: a.maxMarks,
    status: statusOf(a),
    submission: submissionStatus(a.submissions[0]),
    marks: a.submissions[0]?.marks ?? undefined,
  }))
}

export type MyAssignmentDetail = MyAssignment & {
  instructions: string
  allowLate: boolean
  latePenaltyPercent: number
  /** Whether the due time has passed now. */
  overdue: boolean
  file?: { key: string; name: string }
  submittedOn?: string
  feedback?: string
}

/** One of the student's assignments, or null when it is not theirs. */
export async function myAssignment(
  ctx: Context,
  id: string,
): Promise<MyAssignmentDetail | null> {
  await requirePermission(ctx, "assessments", "view")
  const student = await currentStudent(ctx.db, ctx)
  if (!student?.batchIds.length) return null
  const a = await ctx.db.assignment.findFirst({
    where: {
      id,
      batchId: { in: student.batchIds },
      status: { in: ["PUBLISHED", "CLOSED"] },
    },
    include: { submissions: { where: { studentId: student.id } } },
  })
  if (!a) return null
  const s = a.submissions[0]
  return {
    id: a.id,
    title: a.title,
    unit: a.unit,
    due: campusClock(a.dueAt).date,
    maxMarks: a.maxMarks,
    status: statusOf(a),
    submission: submissionStatus(s),
    marks: s?.marks ?? undefined,
    instructions: a.instructions,
    allowLate: a.allowLate,
    latePenaltyPercent: a.latePenaltyPercent,
    overdue: Date.now() > a.dueAt.getTime(),
    file: s
      ? { key: s.fileKey, name: parseKey(s.fileKey)?.name ?? "Submission" }
      : undefined,
    submittedOn: s ? campusClock(s.submittedAt).date : undefined,
    feedback: s?.feedback ?? undefined,
  }
}

// ---------- Submitting ----------

/**
 * The assignment the student may hand in to now, with whether it is late;
 * throws with the reason otherwise.
 */
async function openFor(db: Context["db"] | TenantTx, ctx: Context, id: string) {
  const student = await currentStudent(db, ctx)
  if (!student) throw new AccessError("FORBIDDEN")
  const a = await db.assignment.findFirst({
    where: { id, batchId: { in: student.batchIds }, status: { not: "DRAFT" } },
    include: {
      submissions: {
        where: { studentId: student.id },
        select: { id: true, fileKey: true, marks: true },
      },
    },
  })
  if (!a) throw new ActionError("This assignment is not open to you.")
  if (a.status === "CLOSED")
    throw new ActionError("This assignment is closed for submissions.")
  const previous = a.submissions[0]
  if (previous?.marks != null)
    throw new ActionError("Your work is marked; it cannot be replaced.")
  const late = Date.now() > a.dueAt.getTime()
  if (late && !a.allowLate)
    throw new ActionError("The due date has passed; late work is not accepted.")
  return { assignment: a, studentId: student.id, previous, late }
}

const submitSchema = z.object({
  assignmentId: z.string().min(1),
  file: z.instanceof(File, { message: "Choose a file." }),
})

/**
 * Hands in (or replaces) the student's file. The upload runs outside the
 * transaction, which a slow upload could outlast; the stored file is removed
 * again if saving fails, and a replaced file once saving succeeds.
 */
export async function submitFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ late: boolean }>> {
  const parsed = submitSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: "Choose a file to upload." }
  const { assignmentId, file } = parsed.data

  let key: string
  try {
    await requirePermission(ctx, "assessments", "view")
    await openFor(ctx.db, ctx, assignmentId)
    key = (await uploadFile(ctx, { area: "submission", file })).key
  } catch (e) {
    if (
      e instanceof ActionError ||
      e instanceof AccessError ||
      e instanceof FileRefused
    )
      return { ok: false, error: e.message }
    throw e
  }

  let replaced: string | undefined
  const result = await runAction(
    ctx,
    {
      input: z.object({}),
      module: "assessments",
      // Students hold "own" access; openFor checks the place and the dates.
      permission: { module: "assessments", level: "view" },
      audit: (_i, r: { id: string; title: string; late: boolean }) => ({
        action: "create",
        module: "assessments",
        recordType: "submission",
        recordId: r.id,
        summary: `Handed in “${r.title}”${r.late ? " (late)" : ""}`,
      }),
    },
    async ({ tx }) => {
      const open = await openFor(tx, ctx, assignmentId)
      const data = { fileKey: key, submittedAt: new Date(), isLate: open.late }
      replaced = open.previous?.fileKey
      const s = open.previous
        ? await tx.submission.update({ where: { id: open.previous.id }, data })
        : await tx.submission.create({
            data: {
              ...data,
              tenantId: ctx.tenantId,
              assignmentId,
              studentId: open.studentId,
            },
          })
      return { id: s.id, title: open.assignment.title, late: open.late }
    },
    {},
  )
  if (!result.ok) {
    await deleteFile(key)
    return result
  }
  if (replaced) await deleteFile(replaced)
  return { ok: true, data: { late: result.data.late } }
}

// ---------- Marking ----------

const markSchema = z
  .object({
    submissionId: z.string().min(1),
    marks: z.number().int().min(0).optional(),
    rubricPicks: z.record(z.string(), z.number().int().min(0)).optional(),
    feedback: z.string().trim().max(5000).default(""),
  })
  .refine((v) => v.marks !== undefined || v.rubricPicks, {
    message: "Enter the marks.",
    path: ["marks"],
  })

/**
 * Marks one submission. Rubric picks are scaled to the assignment's marks; a
 * late submission loses the assignment's penalty percent.
 */
export async function markSubmissionFor(ctx: Context, raw: unknown) {
  let changed = false
  const result = await runAction(
    ctx,
    {
      input: markSchema,
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (
        input,
        r: {
          id: string
          name: string
          title: string
          marks: number
          penalty: number
        },
      ) => ({
        action: "update",
        module: "assessments",
        recordType: "submission",
        recordId: input.submissionId,
        summary: `Marked ${r.name} on “${r.title}”: ${r.marks}`,
      }),
    },
    async ({ tx }, input) => {
      const s = await tx.submission.findFirst({
        where: { id: input.submissionId },
        include: {
          student: { select: { name: true } },
          assignment: { include: { rubric: true } },
        },
      })
      if (!s) throw new ActionError("This submission no longer exists.")
      const a = s.assignment
      await assertBatchWork(ctx, a.batchId, "marks.edit")

      let given: number
      if (input.rubricPicks) {
        if (!a.rubric)
          throw new ActionError("This assignment has no marking rubric.")
        const rubric = rubricFromDb(a.rubric)
        const picks = input.rubricPicks
        const complete = rubric.criteria.every(
          (c) => picks[c.id] !== undefined && picks[c.id] < c.levels.length,
        )
        if (!complete)
          throw new ActionError("Pick one level for every criterion.")
        given = rubricMarks(rubric, picks, a.maxMarks)
      } else {
        given = input.marks!
        if (given > a.maxMarks)
          throw new ActionError(`Marks are out of ${a.maxMarks}.`, {
            marks: [`Marks are out of ${a.maxMarks}.`],
          })
      }
      const marks = afterLatePenalty(given, s.isLate, a.latePenaltyPercent)
      await tx.submission.update({
        where: { id: s.id },
        data: {
          marks,
          givenMarks: given,
          feedback: input.feedback || null,
          markedById: ctx.viewer!.membershipId,
          markedAt: new Date(),
        },
      })
      changed =
        marks !== s.marks || (input.feedback || null) !== (s.feedback || null)
      await syncGradeItem(tx, { kind: "ASSIGNMENT", sourceId: a.id })
      return {
        id: s.id,
        name: s.student.name,
        title: a.title,
        marks,
        penalty: marks === given ? 0 : a.latePenaltyPercent,
      }
    },
    raw,
  )
  // Saving the same marks and feedback again tells nobody.
  if (result.ok && changed) await notifyWorkMarked(ctx, result.data.id)
  return result
}

// ---------- Files ----------

/** The student who handed it in, and staff who manage the batch's work. */
export async function canReadSubmissionFile(
  ctx: Context,
  key: string,
): Promise<boolean> {
  const s = await ctx.db.submission.findFirst({
    where: { fileKey: key },
    select: {
      student: { select: { userId: true } },
      assignment: { select: { batchId: true } },
    },
  })
  if (!s) return false
  if (ctx.viewer?.role === "student")
    return s.student.userId === ctx.viewer.membershipId
  const scope = await assessmentScope(ctx)
  return scope === null || scope.includes(s.assignment.batchId)
}
