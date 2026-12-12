import "server-only"
import type { Context } from "@/server/context/context"
import { accessLevel, requirePermission } from "@/server/guards/guards"

// "Own" access to timetable and attendance (trainers, students, parents) is
// worked out here from the signed-in person, never from ids a page sends.

const seated = { status: { not: "CANCELLED" as const } }

/**
 * The batches the viewer may see for a module: `null` means every batch
 * (view or full access); with "own" access, the viewer's own batches — a
 * trainer's taught batches, a student's enrolments, a parent's linked
 * children's enrolments — possibly none.
 */
export async function ownBatchIds(
  ctx: Context,
  module: "timetable" | "attendance",
): Promise<string[] | null> {
  await requirePermission(ctx, module, "view")
  if ((await accessLevel(ctx, module)) !== "own") return null

  const { role, membershipId: userId } = ctx.viewer!
  if (role === "trainer") {
    const rows = await ctx.db.batchTrainer.findMany({
      where: { trainer: { userId } },
      select: { batchId: true },
    })
    return rows.map((r) => r.batchId)
  }
  const student =
    role === "student"
      ? { userId }
      : role === "parent"
        ? { guardians: { some: { portalAccess: true, guardian: { userId } } } }
        : null
  if (!student) return []
  const rows = await ctx.db.enrolment.findMany({
    where: { ...seated, student },
    select: { batchId: true },
    distinct: ["batchId"],
  })
  return rows.map((r) => r.batchId)
}

/** A Prisma `where` on batch id for the scope (`{}` for every batch). */
export const inScope = (ids: string[] | null) => (ids ? { in: ids } : undefined)
