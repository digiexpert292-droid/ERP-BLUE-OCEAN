import "server-only"
import { addDays, campusInstant } from "@/lib/time"
import type { Context } from "@/server/context/context"

// Class cover during leave: the person named on approved leave may open the
// away trainer's classes on those days and take their attendance.

export type Cover = {
  /** Who is away. */
  userId: string
  name: string
  from: Date
  /** The first moment after the leave. */
  until: Date
  batchIds: string[]
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10)

/** The approved leave the signed-in trainer covers, with the batches of each. */
export async function myCover(ctx: Context): Promise<Cover[]> {
  if (ctx.viewer?.role !== "trainer") return []
  const rows = await ctx.db.leaveRequest.findMany({
    where: { coverUserId: ctx.viewer.membershipId, status: "APPROVED" },
    select: {
      userId: true,
      fromDate: true,
      toDate: true,
      user: {
        select: {
          name: true,
          trainer: { select: { batches: { select: { batchId: true } } } },
        },
      },
    },
  })
  return rows.flatMap((r) =>
    r.user.trainer?.batches.length
      ? [
          {
            userId: r.userId,
            name: r.user.name,
            from: campusInstant(isoDay(r.fromDate), "00:00"),
            until: campusInstant(addDays(isoDay(r.toDate), 1), "00:00"),
            batchIds: r.user.trainer.batches.map((b) => b.batchId),
          },
        ]
      : [],
  )
}

/** The leave that puts this class in the viewer's hands, if any. */
export const coverOf = (
  covers: Cover[],
  s: { batchId: string; startsAt: Date },
): Cover | undefined =>
  covers.find(
    (c) =>
      c.batchIds.includes(s.batchId) &&
      s.startsAt >= c.from &&
      s.startsAt < c.until,
  )

/** Conditions matching the covered classes, to add to a scope with OR. */
export const coverWhere = (covers: Cover[]) =>
  covers.map((c) => ({
    batchId: { in: c.batchIds },
    startsAt: { gte: c.from, lt: c.until },
  }))
