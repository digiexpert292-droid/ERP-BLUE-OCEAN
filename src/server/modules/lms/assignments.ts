import "server-only"
import { adminDelete, canAdminDelete } from "@/server/actions/admin-delete"
import { z } from "zod"
import type { AssignmentStatus as DbAssignmentStatus } from "@/generated/prisma/enums"
import {
  afterLatePenalty,
  rubricFitError,
  type AssignmentStatus,
  type Rubric,
  type Submission,
} from "@/lib/lms-rules"
import { campusClock, campusInstant, campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { requirePermission } from "@/server/guards/guards"
import { notifyAssignmentPublished } from "@/server/modules/comms/notifications"
import { syncGradeItem } from "./gradebook"
import { assertBatchWork, assessmentScope, mayDo } from "./scope"

// Assignments set for a batch, their marking rubrics, and the roster of who
// handed in what. Submitting and marking follow in submissions (Task 5).

const seated = { status: { not: "CANCELLED" as const } }
const iso = (d: Date) => d.toISOString().slice(0, 10)
/** Work is due at the end of the campus day. */
const DUE_TIME = "23:59"

const statusFromDb: Record<DbAssignmentStatus, AssignmentStatus> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CLOSED: "Closed",
}
const statusToDb = {
  Draft: "DRAFT",
  Published: "PUBLISHED",
  Closed: "CLOSED",
} as const satisfies Record<AssignmentStatus, DbAssignmentStatus>

const audit = (summary: string, recordId: string, created = false) => ({
  action: created ? ("create" as const) : ("update" as const),
  module: "assessments",
  recordType: "assignment",
  recordId,
  summary,
})

// ---------- Reads ----------

export type AssignmentRow = {
  id: string
  title: string
  batch: string
  unit: string
  due: string
  submitted: number
  marked: number
  students: number
  status: AssignmentStatus
}

export type BatchUnits = { id: string; code: string; units: string[] }

const scopeWhere = (scope: string[] | null) =>
  scope ? { batchId: { in: scope } } : {}

/** Work whose due day is over cannot be newly published. */
function assertStillDue(dueAt: Date) {
  if (dueAt <= new Date())
    throw new ActionError(
      "The due date has passed. Choose a later due date first.",
      { due: ["Choose a due date that has not passed."] },
    )
}

/**
 * After the due date or penalty changed: works out again who was late, and
 * takes the penalty off (or puts it back on) marks already given.
 */
async function recheckLate(
  tx: TenantTx,
  assignmentId: string,
  dueAt: Date,
  percent: number,
) {
  const rows = await tx.submission.findMany({ where: { assignmentId } })
  for (const s of rows) {
    const isLate = s.submittedAt > dueAt
    const marks =
      s.givenMarks === null
        ? s.marks
        : afterLatePenalty(s.givenMarks, isLate, percent)
    if (isLate !== s.isLate || marks !== s.marks)
      await tx.submission.update({
        where: { id: s.id },
        data: { isLate, marks },
      })
  }
}

/** Batches the viewer sets work for, with their course's units. */
export async function assignmentBatches(ctx: Context): Promise<BatchUnits[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return []
  const rows = await ctx.db.batch.findMany({
    where: {
      status: { not: "COMPLETED" },
      ...(scope ? { id: { in: scope } } : {}),
    },
    orderBy: { code: "asc" },
    select: { id: true, code: true, course: { select: { units: true } } },
  })
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    units: b.course.units as string[],
  }))
}

export async function listAssignments(ctx: Context): Promise<AssignmentRow[]> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  if (scope && !scope.length) return []
  const rows = await ctx.db.assignment.findMany({
    where: scopeWhere(scope),
    orderBy: { dueAt: "desc" },
    include: {
      batch: { select: { code: true } },
      submissions: { select: { marks: true } },
    },
  })
  const students = await seatsPerBatch(
    ctx.db,
    rows.map((r) => r.batchId),
  )
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    batch: a.batch.code,
    unit: a.unit,
    due: campusClock(a.dueAt).date,
    submitted: a.submissions.length,
    marked: a.submissions.filter((s) => s.marks != null).length,
    students: students.get(a.batchId) ?? 0,
    status: statusFromDb[a.status],
  }))
}

async function seatsPerBatch(
  db: Context["db"] | TenantTx,
  batchIds: string[],
): Promise<Map<string, number>> {
  const groups = await db.enrolment.groupBy({
    by: ["batchId"],
    where: { ...seated, batchId: { in: [...new Set(batchIds)] } },
    _count: { _all: true },
  })
  return new Map(groups.map((g) => [g.batchId, g._count._all]))
}

export type AssignmentDetail = {
  id: string
  batchId: string
  batchCode: string
  unit: string
  title: string
  instructions: string
  due: string
  maxMarks: number
  status: AssignmentStatus
  allowLate: boolean
  latePenaltyPercent: number
  rubric?: Rubric
  roster: Submission[]
  /** Trainer switches (always true with full access). */
  canEdit: boolean
  canMark: boolean
  /** An admin, while it is a draft. */
  canDelete: boolean
}

/** One assignment with its roster, or null when it is not the viewer's. */
export async function getAssignment(
  ctx: Context,
  id: string,
): Promise<AssignmentDetail | null> {
  await requirePermission(ctx, "assessments", "view")
  const scope = await assessmentScope(ctx)
  const a = await ctx.db.assignment.findFirst({
    where: { id, ...scopeWhere(scope) },
    include: {
      batch: { select: { code: true } },
      rubric: true,
      submissions: true,
    },
  })
  if (!a || (scope && !scope.length)) return null
  const [enrolled, canEdit, canMark, admin] = await Promise.all([
    ctx.db.enrolment.findMany({
      where: { ...seated, batchId: a.batchId },
      select: {
        student: { select: { id: true, name: true, studentNo: true } },
      },
      orderBy: { student: { name: "asc" } },
    }),
    mayDo(ctx, "assignments.create"),
    mayDo(ctx, "marks.edit"),
    canAdminDelete(ctx, "assessments"),
  ])
  const byStudent = new Map(a.submissions.map((s) => [s.studentId, s]))
  const seen = new Set<string>()
  const roster: Submission[] = []
  for (const { student } of enrolled) {
    if (seen.has(student.id)) continue
    seen.add(student.id)
    const s = byStudent.get(student.id)
    roster.push({
      id: s?.id,
      assignmentId: a.id,
      studentId: student.id,
      studentNo: student.studentNo,
      name: student.name,
      status: !s
        ? "Not submitted"
        : s.marks != null
          ? "Marked"
          : s.isLate
            ? "Late"
            : "Submitted",
      submittedOn: s ? campusClock(s.submittedAt).date : undefined,
      late: s?.isLate,
      file: s?.fileKey,
      marks: s?.marks ?? undefined,
      feedback: s?.feedback ?? undefined,
    })
  }
  return {
    id: a.id,
    batchId: a.batchId,
    batchCode: a.batch.code,
    unit: a.unit,
    title: a.title,
    instructions: a.instructions,
    due: campusClock(a.dueAt).date,
    maxMarks: a.maxMarks,
    status: statusFromDb[a.status],
    allowLate: a.allowLate,
    latePenaltyPercent: a.latePenaltyPercent,
    rubric: a.rubric ? rubricFromDb(a.rubric) : undefined,
    roster,
    canEdit,
    canMark,
    canDelete: admin && a.status === "DRAFT",
  }
}

// ---------- Rubrics ----------

const criterionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1, "Name every criterion.").max(120),
  levels: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Name every level.").max(60),
        points: z.number().int().min(0).max(100),
      }),
    )
    .min(2, "Give each criterion at least two levels.")
    .max(5),
})

const rubricSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Give the rubric a title.").max(120),
  criteria: z.array(criterionSchema).min(1).max(12),
})

export function rubricFromDb(r: {
  id: string
  title: string
  criteria: unknown
}): Rubric {
  return {
    id: r.id,
    title: r.title,
    criteria: r.criteria as Rubric["criteria"],
  }
}

/** Every marking rubric of the institute (trainers attach them too). */
export async function listRubrics(ctx: Context): Promise<Rubric[]> {
  await requirePermission(ctx, "assessments", "view")
  const rows = await ctx.db.rubric.findMany({ orderBy: { title: "asc" } })
  return rows.map(rubricFromDb)
}

export function saveRubricsFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ rubrics: z.array(rubricSchema).min(1).max(50) }),
      module: "assessments",
      permission: { module: "assessments", level: "full" },
      audit: (input, r: { saved: number }) => ({
        action: "update",
        module: "assessments",
        recordType: "rubric",
        recordId: "library",
        summary: `Saved ${r.saved} marking rubric${r.saved === 1 ? "" : "s"}`,
      }),
    },
    async ({ tx }, input) => {
      for (const r of input.rubrics) {
        const ids = r.criteria.map((c) => c.id)
        if (new Set(ids).size !== ids.length)
          throw new ActionError(`“${r.title}” repeats a criterion.`)
        const data = { title: r.title, criteria: r.criteria }
        if (r.id) {
          const { count } = await tx.rubric.updateMany({
            where: { id: r.id },
            data,
          })
          if (!count) throw new ActionError(`“${r.title}” no longer exists.`)
          // A rubric already on an assignment must still fit its marks.
          const used = await tx.assignment.findMany({
            where: { rubricId: r.id },
            select: { title: true, maxMarks: true },
          })
          for (const a of used) {
            const error = rubricFitError({ id: r.id, ...r }, a.maxMarks)
            if (error) throw new ActionError(`${a.title}: ${error}`)
          }
        } else {
          await tx.rubric.create({ data: { ...data, tenantId: ctx.tenantId } })
        }
      }
      return { saved: input.rubrics.length }
    },
    raw,
  )
}

// ---------- Assignments ----------

export const assignmentSchema = z.object({
  id: z.string().optional(),
  batchId: z.string().min(1, "Pick a batch."),
  unit: z.string().trim().min(1, "Pick a unit."),
  title: z
    .string()
    .trim()
    .min(3, "Enter a title of at least 3 letters.")
    .max(200),
  instructions: z.string().trim().max(20_000).default(""),
  due: z.iso.date("Pick the due date."),
  maxMarks: z.number().int().min(1).max(1000),
  rubricId: z.string().nullable().default(null),
  allowLate: z.boolean().default(false),
  latePenaltyPercent: z.number().int().min(0).max(100).default(0),
  status: z.enum(["Draft", "Published"]),
})

export async function saveAssignmentFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: assignmentSchema,
      module: "assessments",
      // Trainers hold "own" access; assertBatchWork checks batch and switch.
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { id: string; created: boolean; published: boolean }) =>
        audit(
          `${r.created ? "Set" : "Edited"} assignment “${input.title}”${
            input.status === "Published" ? " (published)" : ""
          }`,
          r.id,
          r.created,
        ),
    },
    async ({ tx }, input) => {
      await assertBatchWork(ctx, input.batchId, "assignments.create")
      const batch = await tx.batch.findFirst({
        where: { id: input.batchId },
        select: { startDate: true, course: { select: { units: true } } },
      })
      if (!batch) throw new ActionError("This batch no longer exists.")
      if (!(batch.course.units as string[]).includes(input.unit))
        throw new ActionError("Pick one of the course's units.", {
          unit: ["Pick one of the course's units."],
        })
      if (input.due < iso(batch.startDate))
        throw new ActionError("The due date is before the batch starts.", {
          due: ["The due date is before the batch starts."],
        })
      if (input.rubricId) {
        const rubric = await tx.rubric.findFirst({
          where: { id: input.rubricId },
        })
        if (!rubric) throw new ActionError("This rubric no longer exists.")
        const error = rubricFitError(rubricFromDb(rubric), input.maxMarks)
        if (error) throw new ActionError(error, { rubricId: [error] })
      }
      const data = {
        unit: input.unit,
        title: input.title,
        instructions: input.instructions,
        dueAt: campusInstant(input.due, DUE_TIME),
        maxMarks: input.maxMarks,
        rubricId: input.rubricId,
        allowLate: input.allowLate,
        latePenaltyPercent: input.allowLate ? input.latePenaltyPercent : 0,
        status: statusToDb[input.status],
      }

      if (input.id) {
        const current = await tx.assignment.findFirst({
          where: { id: input.id },
          include: { submissions: { select: { marks: true } } },
        })
        if (!current) throw new ActionError("This assignment no longer exists.")
        if (current.batchId !== input.batchId)
          throw new ActionError("An assignment stays on its batch.")
        if (current.status === "CLOSED")
          throw new ActionError("Reopen the assignment before editing it.")
        if (current.submissions.length && input.status === "Draft")
          throw new ActionError(
            "Students have handed in work; it cannot go back to a draft.",
          )
        if (
          current.submissions.some((s) => s.marks != null) &&
          input.maxMarks !== current.maxMarks
        )
          throw new ActionError(
            "Some work is marked already, so the marks cannot change.",
          )
        if (current.status === "DRAFT" && data.status === "PUBLISHED")
          assertStillDue(data.dueAt)
        await tx.assignment.update({ where: { id: current.id }, data })
        // Late work that is no longer accepted keeps the penalty it had.
        const percent = input.allowLate
          ? data.latePenaltyPercent
          : current.latePenaltyPercent
        if (
          current.submissions.length &&
          (data.dueAt.getTime() !== current.dueAt.getTime() ||
            percent !== current.latePenaltyPercent)
        )
          await recheckLate(tx, current.id, data.dueAt, percent)
        await syncGradeItem(tx, { kind: "ASSIGNMENT", sourceId: current.id })
        return {
          id: current.id,
          created: false,
          published: current.status === "DRAFT" && data.status === "PUBLISHED",
        }
      }

      if (input.due < campusToday())
        throw new ActionError("The due date has passed.", {
          due: ["The due date has passed."],
        })
      const a = await tx.assignment.create({
        data: {
          ...data,
          tenantId: ctx.tenantId,
          batchId: input.batchId,
          createdById: ctx.viewer!.membershipId,
        },
      })
      await syncGradeItem(tx, { kind: "ASSIGNMENT", sourceId: a.id })
      return { id: a.id, created: true, published: a.status === "PUBLISHED" }
    },
    raw,
  )
  if (result.ok && result.data.published)
    await notifyAssignmentPublished(ctx, result.data.id)
  return result
}

/** Publish a draft, close a published assignment, or reopen a closed one. */
export async function setAssignmentStatusFor(ctx: Context, raw: unknown) {
  const result = await runAction(
    ctx,
    {
      input: z.object({
        id: z.string().min(1),
        status: z.enum(["Published", "Closed"]),
      }),
      module: "assessments",
      permission: { module: "assessments", level: "view" },
      audit: (input, r: { id: string; title: string; published: boolean }) =>
        audit(
          `${input.status === "Closed" ? "Closed" : "Published"} assignment “${r.title}”`,
          input.id,
        ),
    },
    async ({ tx }, input) => {
      const a = await tx.assignment.findFirst({ where: { id: input.id } })
      if (!a) throw new ActionError("This assignment no longer exists.")
      await assertBatchWork(ctx, a.batchId, "assignments.create")
      if (input.status === "Closed" && a.status === "DRAFT")
        throw new ActionError("Publish the assignment before closing it.")
      if (input.status === "Published" && a.status === "DRAFT")
        assertStillDue(a.dueAt)
      await tx.assignment.update({
        where: { id: a.id },
        data: { status: statusToDb[input.status] },
      })
      await syncGradeItem(tx, { kind: "ASSIGNMENT", sourceId: a.id })
      return {
        id: a.id,
        title: a.title,
        published: a.status === "DRAFT" && input.status === "Published",
      }
    },
    raw,
  )
  if (result.ok && result.data.published)
    await notifyAssignmentPublished(ctx, result.data.id)
  return result
}

/** Deletes a draft assignment. */
export const deleteAssignmentFor = adminDelete(
  {
    module: "assessments",
    permission: "assessments",
    recordType: "assignment",
    what: "Assignment",
  },
  async ({ tx }, id) => {
    const found = await tx.assignment.findFirst({
      where: { id },
      select: {
        title: true,
        status: true,
        _count: { select: { submissions: true } },
      },
    })
    if (!found) throw new ActionError("This assignment no longer exists.")
    if (found.status !== "DRAFT" || found._count.submissions)
      throw new ActionError(
        "Only a draft assignment can be deleted. Close this one instead.",
      )
    await tx.assignment.delete({ where: { id } })
    await syncGradeItem(tx, { kind: "ASSIGNMENT", sourceId: id })
    return found.title
  },
)
