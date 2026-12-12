import "server-only"
import type { TrainerPermissionKey } from "@/lib/rbac"
import type { Context } from "@/server/context/context"
import {
  AccessError,
  accessLevel,
  canDo,
  requirePermission,
} from "@/server/guards/guards"
import { taughtBatchIds, trainerSwitchOn } from "@/server/modules/lms/scope"

// Who may see and change exams and results. Desk roles see every batch; a
// trainer's "own" is the batches they teach; a student's is their own record
// and a parent's their children with portal access.

const seated = { status: { not: "CANCELLED" as const } }

/** Whether the viewer reads exams institute-wide (desk roles, not "own"). */
export async function isExamDesk(ctx: Context): Promise<boolean> {
  return (
    (await canDo(ctx, "exams", "view")) &&
    (await accessLevel(ctx, "exams")) !== "own"
  )
}

/** Throws unless the viewer reads exams institute-wide. */
export async function requireExamDesk(ctx: Context): Promise<void> {
  await requirePermission(ctx, "exams", "view")
  if (!(await isExamDesk(ctx))) throw new AccessError("FORBIDDEN")
}

/** Batches whose exams the viewer sees: `null` is every batch. */
export async function examScope(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "exams", "view")
  if (await isExamDesk(ctx)) return null
  return ctx.viewer?.role === "trainer" ? taughtBatchIds(ctx) : []
}

/**
 * Students whose results the viewer may read: `null` for exam staff, the
 * students of a trainer's batches, a student themself, a parent's children
 * with portal access.
 */
export async function resultStudents(ctx: Context): Promise<string[] | null> {
  await requirePermission(ctx, "exams", "view")
  if (await isExamDesk(ctx)) return null
  const { role, membershipId: userId } = ctx.viewer!
  const where =
    role === "student"
      ? { userId }
      : role === "parent"
        ? { guardians: { some: { portalAccess: true, guardian: { userId } } } }
        : role === "trainer"
          ? {
              enrolments: {
                some: { ...seated, batchId: { in: await taughtBatchIds(ctx) } },
              },
            }
          : null
  if (!where) return []
  const rows = await ctx.db.student.findMany({ where, select: { id: true } })
  return rows.map((r) => r.id)
}

/**
 * Throws unless the viewer may do this exam work on the batch: full access,
 * or a trainer who teaches it with the switch on.
 */
export async function assertExamWork(
  ctx: Context,
  batchId: string,
  switchKey: TrainerPermissionKey,
): Promise<void> {
  if (await canDo(ctx, "exams", "full")) return
  if (
    ctx.viewer?.role !== "trainer" ||
    (await accessLevel(ctx, "exams")) !== "own" ||
    !(await taughtBatchIds(ctx)).includes(batchId) ||
    !(await trainerSwitchOn(ctx, switchKey))
  )
    throw new AccessError("FORBIDDEN")
}
