import "server-only"
import { trainerPermissions, type TrainerPermissionKey } from "@/lib/rbac"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { AccessError, accessLevel, canDo } from "@/server/guards/guards"

// Who may see and change learning content. "Own" access is worked out from
// the signed-in person: a trainer's courses are the courses of the batches
// they teach, a student's are the courses of their enrolments.

const seated = { status: { not: "CANCELLED" as const } }

/** The signed-in student and the batches they hold a place on, or null. */
export async function currentStudent(
  db: Context["db"] | TenantTx,
  ctx: Context,
): Promise<{ id: string; batchIds: string[] } | null> {
  if (ctx.viewer?.role !== "student") return null
  const student = await db.student.findFirst({
    where: { userId: ctx.viewer.membershipId },
    select: {
      id: true,
      enrolments: { where: seated, select: { batchId: true } },
    },
  })
  return student
    ? { id: student.id, batchIds: student.enrolments.map((e) => e.batchId) }
    : null
}

/** Whether a trainer's switch (e.g. "lessons.manage") is on. */
export async function trainerSwitchOn(
  ctx: Context,
  key: TrainerPermissionKey,
): Promise<boolean> {
  const saved = await ctx.db.userSwitch.findFirst({
    where: { userId: ctx.viewer!.membershipId, key },
    select: { enabled: true },
  })
  return (
    saved?.enabled ?? trainerPermissions.find((p) => p.key === key)!.default
  )
}

/** Courses of the batches the signed-in trainer teaches. */
export async function taughtCourseIds(ctx: Context): Promise<string[]> {
  if (ctx.viewer?.role !== "trainer") return []
  const rows = await ctx.db.batch.findMany({
    where: {
      trainers: { some: { trainer: { userId: ctx.viewer.membershipId } } },
    },
    select: { courseId: true },
    distinct: ["courseId"],
  })
  return rows.map((r) => r.courseId)
}

/** Courses the signed-in student is enrolled on (cancelled places left out). */
export async function enrolledCourseIds(ctx: Context): Promise<string[]> {
  if (ctx.viewer?.role !== "student") return []
  const rows = await ctx.db.enrolment.findMany({
    where: { ...seated, student: { userId: ctx.viewer.membershipId } },
    select: { batch: { select: { courseId: true } } },
  })
  return [...new Set(rows.map((r) => r.batch.courseId))]
}

/**
 * The courses whose content the viewer may manage: `null` means every course
 * (lessons full access); a trainer gets the courses they teach; anyone else
 * none.
 */
export async function contentScope(ctx: Context): Promise<string[] | null> {
  if (await canDo(ctx, "lessons", "full")) return null
  if ((await accessLevel(ctx, "lessons")) === "own") return taughtCourseIds(ctx)
  return []
}

/** Whether the viewer may add, edit and upload content for any course. */
export async function canEditContent(ctx: Context): Promise<boolean> {
  if (await canDo(ctx, "lessons", "full")) return true
  if (ctx.viewer?.role !== "trainer") return false
  return trainerSwitchOn(ctx, "lessons.manage")
}

/** Throws unless the viewer may change this course's lessons and materials. */
export async function assertEditsCourse(
  ctx: Context,
  courseId: string,
): Promise<void> {
  if (await canDo(ctx, "lessons", "full")) return
  if (
    ctx.viewer?.role !== "trainer" ||
    (await accessLevel(ctx, "lessons")) !== "own" ||
    !(await taughtCourseIds(ctx)).includes(courseId) ||
    !(await trainerSwitchOn(ctx, "lessons.manage"))
  )
    throw new AccessError("FORBIDDEN")
}

/** Batches the signed-in trainer teaches. */
export async function taughtBatchIds(ctx: Context): Promise<string[]> {
  if (ctx.viewer?.role !== "trainer") return []
  const rows = await ctx.db.batchTrainer.findMany({
    where: { trainer: { userId: ctx.viewer.membershipId } },
    select: { batchId: true },
  })
  return rows.map((r) => r.batchId)
}

/**
 * Batches whose assignments, quizzes and marks the viewer manages: `null`
 * means every batch (assessments full access); a trainer gets the batches
 * they teach; anyone else none.
 */
export async function assessmentScope(ctx: Context): Promise<string[] | null> {
  if (await canDo(ctx, "assessments", "full")) return null
  if ((await accessLevel(ctx, "assessments")) === "own")
    return taughtBatchIds(ctx)
  return []
}

/**
 * Throws unless the viewer may do this assessment work on the batch: full
 * access, or a trainer who teaches it with the switch on.
 */
export async function assertBatchWork(
  ctx: Context,
  batchId: string,
  switchKey: TrainerPermissionKey,
): Promise<void> {
  if (await canDo(ctx, "assessments", "full")) return
  if (
    ctx.viewer?.role !== "trainer" ||
    (await accessLevel(ctx, "assessments")) !== "own" ||
    !(await taughtBatchIds(ctx)).includes(batchId) ||
    !(await trainerSwitchOn(ctx, switchKey))
  )
    throw new AccessError("FORBIDDEN")
}

/** Whether a trainer's switch allows this (always true with full access). */
export async function mayDo(
  ctx: Context,
  switchKey: TrainerPermissionKey,
): Promise<boolean> {
  if (await canDo(ctx, "assessments", "full")) return true
  return ctx.viewer?.role === "trainer" && trainerSwitchOn(ctx, switchKey)
}

/**
 * Courses whose question bank the viewer manages: `null` means every course
 * (assessments full access); a trainer gets the courses they teach.
 */
export async function questionScope(ctx: Context): Promise<string[] | null> {
  if (await canDo(ctx, "assessments", "full")) return null
  if ((await accessLevel(ctx, "assessments")) === "own")
    return taughtCourseIds(ctx)
  return []
}

/** Throws unless the viewer may change this course's question bank. */
export async function assertQuestionCourse(
  ctx: Context,
  courseId: string,
): Promise<void> {
  const scope = await questionScope(ctx)
  if (scope !== null && !scope.includes(courseId))
    throw new AccessError("FORBIDDEN")
}
