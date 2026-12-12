import "server-only"
import { z } from "zod"
import {
  badgesEarned,
  defaultBadges,
  pointsFor,
  streak,
  type PointEvent,
} from "@/lib/engagement-rules"
import { campusToday } from "@/lib/time"
import { ActionError, runAction } from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import { AccessError, canDo, requirePermission } from "@/server/guards/guards"
import { currentStudent, taughtBatchIds } from "@/server/modules/lms/scope"

// Points are counted from activity already in the database (Call 2); badges
// are the fixed set in `defaultBadges` (Call 3). Nothing is stored.

const day = (d: Date) => d.toISOString().slice(0, 10)

/** Point events per student, one read per source. */
export async function activityFor(
  db: Context["db"],
  studentIds: string[],
): Promise<Map<string, PointEvent[]>> {
  const out = new Map<string, PointEvent[]>(studentIds.map((id) => [id, []]))
  if (!studentIds.length) return out
  const where = { studentId: { in: studentIds } }
  const [lessons, quizzes, work, students] = await Promise.all([
    db.lessonProgress.findMany({
      where,
      select: { studentId: true, completedAt: true },
    }),
    db.quizAttempt.findMany({
      where: { ...where, submittedAt: { not: null } },
      select: { studentId: true, submittedAt: true },
    }),
    db.submission.findMany({
      where,
      select: { studentId: true, submittedAt: true },
    }),
    db.student.findMany({
      where: { id: { in: studentIds }, userId: { not: null } },
      select: { id: true, userId: true },
    }),
  ])
  const byUser = new Map(students.map((s) => [s.userId!, s.id]))
  const userIds = [...byUser.keys()]
  const [posts, accepted] = await Promise.all([
    db.post.findMany({
      where: { authorId: { in: userIds }, hidden: false },
      select: { id: true, authorId: true, createdAt: true },
    }),
    db.thread.findMany({
      where: { acceptedPostId: { not: null } },
      select: { acceptedPostId: true },
    }),
  ])
  const push = (id: string, kind: PointEvent["kind"], at: Date) =>
    out.get(id)?.push({ kind, at: day(at) })
  for (const r of lessons) push(r.studentId, "lesson", r.completedAt)
  for (const r of quizzes) push(r.studentId, "quiz", r.submittedAt!)
  for (const r of work) push(r.studentId, "assignment", r.submittedAt)
  const acceptedIds = new Set(accepted.map((t) => t.acceptedPostId))
  for (const p of posts) {
    const id = byUser.get(p.authorId)!
    push(id, "post", p.createdAt)
    if (acceptedIds.has(p.id)) push(id, "answer-accepted", p.createdAt)
  }
  const today = campusToday()
  for (const [id, events] of out) {
    const s = streak(
      events.map((e) => e.at),
      today,
    )
    for (let i = 0; i < s.days; i++)
      events.push({ kind: "streak-day", at: today })
    out.set(id, events)
  }
  return out
}

export type Engagement = {
  points: number
  counts: Partial<Record<PointEvent["kind"], number>>
  streak: { days: number; alive: boolean }
  earned: string[]
}

function summarise(events: PointEvent[]): Engagement {
  const counts: Engagement["counts"] = {}
  for (const e of events) counts[e.kind] = (counts[e.kind] ?? 0) + 1
  const points = pointsFor(events)
  const s = streak(
    events.filter((e) => e.kind !== "streak-day").map((e) => e.at),
    campusToday(),
  )
  return {
    points,
    counts,
    streak: s,
    earned: badgesEarned(defaultBadges, { counts, points, streak: s.days }),
  }
}

export async function studentEngagement(
  ctx: Context,
  studentId: string,
): Promise<Engagement> {
  await requirePermission(ctx, "lessons", "view")
  if (!(await canDo(ctx, "lessons", "full"))) {
    const me = await currentStudent(ctx.db, ctx)
    if (me?.id !== studentId) throw new AccessError("FORBIDDEN")
  }
  const events = (await activityFor(ctx.db, [studentId])).get(studentId) ?? []
  return summarise(events)
}

/** Points of every student seated on a batch (unfiltered; see `leaderboard`). */
export async function classPoints(
  ctx: Context,
  batchId: string,
): Promise<{ id: string; name: string; points: number }[]> {
  await requirePermission(ctx, "lessons", "view")
  if (!(await canDo(ctx, "lessons", "full"))) {
    const me = await currentStudent(ctx.db, ctx)
    const allowed =
      ctx.viewer?.role === "trainer"
        ? await taughtBatchIds(ctx)
        : (me?.batchIds ?? [])
    if (!allowed.includes(batchId)) throw new AccessError("FORBIDDEN")
  }
  const seats = await ctx.db.enrolment.findMany({
    where: { batchId, status: { not: "CANCELLED" } },
    select: { student: { select: { id: true, name: true } } },
  })
  const activity = await activityFor(
    ctx.db,
    seats.map((s) => s.student.id),
  )
  return seats.map((s) => ({
    id: s.student.id,
    name: s.student.name,
    points: pointsFor(activity.get(s.student.id) ?? []),
  }))
}

export async function optedOutIds(
  ctx: Context,
  studentIds: string[],
): Promise<string[]> {
  const rows = await ctx.db.leaderboardOptOut.findMany({
    where: { studentId: { in: studentIds } },
    select: { studentId: true },
  })
  return rows.map((r) => r.studentId)
}

/** Leaderboards of running batches in the viewer's scope (desk and trainers). */
export async function boards(ctx: Context) {
  await requirePermission(ctx, "lessons", "view")
  const full = await canDo(ctx, "lessons", "full")
  const ids = full ? null : await taughtBatchIds(ctx)
  const batches = await ctx.db.batch.findMany({
    where: {
      status: "RUNNING",
      ...(ids ? { id: { in: ids } } : {}),
    },
    orderBy: { code: "asc" },
    select: { id: true, code: true },
  })
  return Promise.all(
    batches.map(async (b) => {
      const rows = await classPoints(ctx, b.id)
      return {
        id: b.id,
        code: b.code,
        rows,
        optedOut: await optedOutIds(
          ctx,
          rows.map((r) => r.id),
        ),
      }
    }),
  )
}

/** The signed-in student's achievements and class board. */
export async function myAchievements(ctx: Context) {
  const me = await currentStudent(ctx.db, ctx)
  if (!me) return null
  const engagement = await studentEngagement(ctx, me.id)
  const batchId = me.batchIds[0]
  const rows = batchId ? await classPoints(ctx, batchId) : []
  return {
    studentId: me.id,
    engagement,
    rows,
    optedOut: await optedOutIds(
      ctx,
      rows.map((r) => r.id),
    ),
  }
}

export function setLeaderboardOptOutFor(ctx: Context, raw: unknown) {
  return runAction(
    ctx,
    {
      input: z.object({ hidden: z.boolean() }),
      module: "lms",
      permission: { module: "lessons", level: "view" },
      audit: (input) => ({
        action: "update",
        module: "lms",
        recordType: "leaderboard_opt_out",
        recordId: ctx.viewer!.membershipId,
        summary: input.hidden
          ? "Left the class leaderboard"
          : "Joined the class leaderboard",
      }),
    },
    async ({ tx }, input) => {
      const me = await currentStudent(tx, ctx)
      if (!me) throw new ActionError("Only students appear on leaderboards.")
      await tx.leaderboardOptOut.deleteMany({ where: { studentId: me.id } })
      if (input.hidden)
        await tx.leaderboardOptOut.create({
          data: { tenantId: ctx.tenantId, studentId: me.id },
        })
      return { hidden: input.hidden }
    },
    raw,
  )
}
