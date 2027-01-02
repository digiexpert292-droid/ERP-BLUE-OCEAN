import "server-only"
import { z } from "zod"
import { campusClock } from "@/lib/time"
import {
  ActionError,
  runAction,
  type ActionResult,
} from "@/server/actions/define-action"
import type { Context } from "@/server/context/context"
import type { TenantTx } from "@/server/db/tenant-scope"
import { canDo } from "@/server/guards/guards"
import { coverOf, myCover } from "./cover"
import { assertTeachesBatch, roster } from "./sessions"

// Taking attendance for one class. Every student on the class roster gets a
// mark; saving again replaces the marks. A trainer marks only their own
// batches with "attendance.take" on, and changes marks more than 24 hours
// after the class only with "attendance.edit_late". Permission row: "attendance".

const toMark = {
  Present: "PRESENT",
  Late: "LATE",
  Absent: "ABSENT",
  Excused: "EXCUSED",
} as const

/** Hours after a class ends when a trainer needs "attendance.edit_late". */
const LATE_AFTER_HOURS = 24

export const attendanceSchema = z.object({
  sessionId: z.string().min(1),
  marks: z
    .array(
      z.object({
        studentId: z.string().min(1),
        mark: z.enum(["Present", "Late", "Absent", "Excused"]),
      }),
    )
    .max(500),
})

/**
 * The signed-in trainer as the class's trainer, when they take attendance in
 * place of its trainer on leave; nothing otherwise.
 */
async function coveringTrainer(
  ctx: Context,
  tx: TenantTx,
  session: {
    batchId: string
    startsAt: Date
    trainerId: string | null
    trainer: { userId: string | null } | null
  },
): Promise<{ trainerId?: string }> {
  const cover = coverOf(await myCover(ctx), session)
  if (!cover) return {}
  if (session.trainerId && session.trainer?.userId !== cover.userId) return {}
  const me = await tx.trainer.findFirst({
    where: { userId: ctx.viewer!.membershipId },
    select: { id: true },
  })
  return me ? { trainerId: me.id } : {}
}

export function saveAttendanceFor(
  ctx: Context,
  raw: unknown,
): Promise<ActionResult<{ saved: number; absent: number; label: string }>> {
  return runAction(
    ctx,
    {
      input: attendanceSchema,
      module: "attendance",
      // "Own" access is enough to try; assertTeachesBatch decides.
      permission: { module: "attendance", level: "view" },
      audit: (input, r) => ({
        action: "update",
        module: "attendance",
        recordType: "class_session",
        recordId: input.sessionId,
        summary: `Attendance saved: ${r.label} (${r.saved} students, ${r.absent} absent)`,
      }),
    },
    async ({ tx }, input) => {
      const session = await tx.classSession.findFirst({
        where: { id: input.sessionId },
        select: {
          id: true,
          batchId: true,
          startsAt: true,
          endsAt: true,
          status: true,
          trainerId: true,
          trainer: { select: { userId: true } },
          batch: { select: { code: true } },
        },
      })
      if (!session) throw new ActionError("This class no longer exists.")
      await assertTeachesBatch(
        ctx,
        session.batchId,
        "attendance.take",
        "attendance",
        session.startsAt,
      )

      if (session.status === "CANCELLED")
        throw new ActionError(
          "This class was cancelled, so attendance is not taken.",
        )
      if (session.startsAt > new Date())
        throw new ActionError("Attendance opens when the class starts.")
      const hoursSinceEnd = (Date.now() - session.endsAt.getTime()) / 3_600_000
      if (
        hoursSinceEnd > LATE_AFTER_HOURS &&
        !(await canDo(ctx, "attendance", "full"))
      )
        await assertTeachesBatch(
          ctx,
          session.batchId,
          "attendance.edit_late",
          "attendance",
          session.startsAt,
        )

      const students = await roster(
        tx,
        session.id,
        session.batchId,
        session.startsAt,
      )
      const onRoster = new Set(students.map((s) => s.studentId))
      const marks = new Map(input.marks.map((m) => [m.studentId, m.mark]))
      if ([...marks.keys()].some((id) => !onRoster.has(id)))
        throw new ActionError("A marked student is not on this class's roster.")
      if (students.some((s) => !marks.has(s.studentId)))
        throw new ActionError("Mark every student before saving.")

      const markedBy = ctx.viewer?.membershipId ?? null
      for (const [studentId, mark] of marks)
        await tx.attendance.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId } },
          create: {
            tenantId: ctx.tenantId,
            sessionId: session.id,
            studentId,
            mark: toMark[mark],
            markedBy,
          },
          update: { mark: toMark[mark], markedBy, markedAt: new Date() },
        })
      await tx.classSession.update({
        where: { id: session.id },
        data: {
          status: "COMPLETED",
          // Whoever covered the class taught it: the hours are theirs.
          ...(await coveringTrainer(ctx, tx, session)),
        },
      })
      const at = campusClock(session.startsAt)
      return {
        saved: marks.size,
        absent: [...marks.values()].filter((m) => m === "Absent").length,
        label: `${session.batch.code} ${at.date} ${at.time}`,
      }
    },
    raw,
  )
}
