import "server-only"
import type { RuleKey } from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { resitStudentIds } from "@/server/modules/exams/exams"
import { usersWithFull } from "@/server/people/full-access"
import { batchTrainerUsers } from "./learning-notices"
import { notifyRule } from "./notifications"

// Automatic notices about exams, results on their way and certificates.
// Called after the save committed; whoever did it is not told about it.

function tell(
  ctx: Context,
  key: RuleKey,
  userIds: (string | null)[],
  values: Record<string, string>,
  link: string,
) {
  const me = ctx.viewer?.membershipId
  return notifyRule(ctx, key, {
    userIds: userIds.filter((id): id is string => !!id && id !== me),
    values,
    link,
  })
}

/** Logins of these students and of their parents with portal access. */
export async function studentsAndParents(ctx: Context, studentIds: string[]) {
  const rows = await ctx.db.student.findMany({
    where: { id: { in: studentIds } },
    select: {
      userId: true,
      guardians: {
        where: { portalAccess: true },
        select: { guardian: { select: { userId: true } } },
      },
    },
  })
  return {
    students: rows.map((r) => r.userId),
    parents: rows.flatMap((r) => r.guardians.map((g) => g.guardian.userId)),
  }
}

/** An exam was scheduled, moved or cancelled: candidates, parents, trainers and invigilators. */
export async function notifyExam(
  ctx: Context,
  examId: string,
  what: "scheduled" | "moved" | "cancelled",
  reason = "",
) {
  const e = await ctx.db.exam.findFirst({
    where: { id: examId },
    include: {
      batch: {
        select: {
          code: true,
          enrolments: {
            where: { status: { not: "CANCELLED" } },
            select: { studentId: true },
          },
        },
      },
      room: { select: { name: true } },
      invigilators: {
        select: { user: { select: { id: true, role: true } } },
      },
    },
  })
  if (!e) return
  const when = `${formatDate(e.date.toISOString().slice(0, 10))} ${e.startTime}–${e.endTime}`
  const values = {
    exam: `${e.batch.code} ${e.unit}${e.attempt > 1 ? " resit" : ""}`,
    unit: e.unit,
    batch_code: e.batch.code,
    change: what,
    details:
      what === "cancelled"
        ? `It was on ${when}. ${reason}`.trim()
        : `${when} · ${e.room?.name ?? "room to be told"}`,
  }
  const ids =
    e.attempt > 1
      ? await resitStudentIds(ctx.db, e)
      : e.batch.enrolments.map((p) => p.studentId)
  const { students, parents } = await studentsAndParents(ctx, ids)
  await tell(ctx, "exam", students, values, "/student/results")
  await tell(ctx, "exam", parents, values, "/parent/results")
  const trainers = new Set(await batchTrainerUsers(ctx, { id: e.batchId }))
  const office: string[] = []
  for (const { user } of e.invigilators)
    if (user.role.key === "trainer") trainers.add(user.id)
    else office.push(user.id)
  await tell(ctx, "exam", [...trainers], values, `/trainer/exams/${e.id}`)
  await tell(ctx, "exam", office, values, `/admin/exams/${e.id}`)
}

async function sheetOf(ctx: Context, id: string) {
  return ctx.db.resultSheet.findFirst({
    where: { id },
    include: { batch: { select: { code: true } } },
  })
}

/** A trainer sent exam results: tell those who approve them. */
export async function notifyResultsSent(ctx: Context, sheetId: string) {
  const s = await sheetOf(ctx, sheetId)
  if (!s) return
  await tell(
    ctx,
    "approval-needed",
    await usersWithFull(ctx.db, "exams"),
    {
      work: `${s.unit} exam results`,
      batch_code: s.batch.code,
      from: ctx.viewer?.name ?? "a trainer",
    },
    `/admin/exams/results/${s.id}`,
  )
}

/** Exam results were approved or sent back: tell the trainer who sent them. */
export async function notifyResultsReviewed(ctx: Context, sheetId: string) {
  const s = await sheetOf(ctx, sheetId)
  if (!s) return
  const trainers = await batchTrainerUsers(ctx, { id: s.batchId })
  const approved = s.status === "APPROVED"
  await tell(
    ctx,
    "work-reviewed",
    s.submittedById && trainers.includes(s.submittedById)
      ? [s.submittedById]
      : trainers,
    {
      work: `${s.batch.code} ${s.unit} exam results`,
      result: approved ? "approved" : "returned to you",
      note: approved
        ? "Students see them once they are published."
        : (s.returnNote ?? ""),
    },
    approved ? `/trainer/exams/results/${s.id}` : "/trainer/exams/marks",
  )
}

/** A certificate was issued, re-issued or cancelled: tell its student and parents. */
export async function notifyCertificate(
  ctx: Context,
  number: string,
  what: "issued" | "re-issued" | "cancelled",
) {
  const c = await ctx.db.certificate.findFirst({
    where: { number },
    select: { studentId: true, studentName: true, course: true },
  })
  if (!c) return
  const { students, parents } = await studentsAndParents(ctx, [c.studentId])
  const values = {
    student_name: c.studentName,
    course_name: c.course,
    change: what,
    certificate_number: number,
    details:
      what === "cancelled"
        ? "Please contact the office."
        : "It can be downloaded from the student portal.",
  }
  await tell(ctx, "certificate", students, values, "/student/certificates")
  await tell(ctx, "certificate", parents, values, "/parent/results")
}
