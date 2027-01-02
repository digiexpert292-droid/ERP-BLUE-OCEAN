import "server-only"
import {
  awardFor,
  bestResults,
  type Award,
  type GradeRule,
  type UnitResult,
} from "@/lib/exam-rules"
import { addDays, campusClock, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { AccessError } from "@/server/guards/guards"
import { studentAttendance } from "@/server/modules/schedule/attendance-stats"
import { examRows, unitNoOf, resultStatusFromDb, type ExamRow } from "./exams"
import { gradeRulesFor } from "./grades"
import { examScope, isExamDesk, requireExamDesk, resultStudents } from "./scope"

// A student's unit results and transcript. Students and parents see published
// results only; exam staff also see sheets still on their way.

const seated = { status: { not: "CANCELLED" as const } }

async function assertMayRead(ctx: Context, studentId: string) {
  const scope = await resultStudents(ctx)
  if (scope && !scope.includes(studentId)) throw new AccessError("FORBIDDEN")
}

/** Every place the student holds, latest first. */
async function placesOf(ctx: Context, studentId: string) {
  const rows = await ctx.db.enrolment.findMany({
    where: { ...seated, studentId },
    orderBy: { enrolledOn: "desc" },
    select: {
      batch: {
        select: {
          id: true,
          code: true,
          course: {
            select: {
              id: true,
              name: true,
              credits: true,
              units: true,
              programme: { select: { name: true, shortName: true } },
            },
          },
        },
      },
    },
  })
  return rows.map((r) => r.batch)
}

/**
 * A student's result in each unit, in the course's unit order: the best
 * published one when they sat it more than once. One course only when given.
 */
export async function studentResults(
  ctx: Context,
  studentId: string,
  courseId?: string,
): Promise<UnitResult[]> {
  await assertMayRead(ctx, studentId)
  const desk = await isExamDesk(ctx)
  const rows = await ctx.db.result.findMany({
    where: {
      studentId,
      sheet: {
        ...(desk ? {} : { status: "PUBLISHED" }),
        ...(courseId ? { batch: { courseId } } : {}),
      },
    },
    include: {
      sheet: {
        select: {
          unit: true,
          status: true,
          attempt: true,
          batch: {
            select: {
              course: { select: { id: true, name: true, units: true } },
            },
          },
        },
      },
    },
  })
  return bestResults(
    rows.map((r) => ({
      courseId: r.sheet.batch.course.id,
      course: r.sheet.batch.course.name,
      attempt: r.sheet.attempt,
      unit: r.sheet.unit,
      unitNo: unitNoOf(r.sheet.batch.course.units, r.sheet.unit),
      credits: r.credits,
      assessment: "Coursework + exam",
      coursework: Number(r.coursework),
      exam: r.exam === null ? null : Number(r.exam),
      score: Number(r.final),
      grade: r.grade,
      passing: r.passing,
      status: resultStatusFromDb[r.sheet.status],
      published: r.sheet.status === "PUBLISHED",
    })),
  ).sort((a, b) => a.course!.localeCompare(b.course!) || a.unitNo - b.unitNo)
}

export type Transcript = {
  student: { id: string; studentNo: string; name: string; fatherName: string }
  programme: string
  course: string
  courseId: string
  /** Every course the student holds a place on, latest first. */
  courses: { id: string; name: string }[]
  batch: string
  /** All their batches of this course. */
  batches: string[]
  units: string[]
  totalCredits: number
  /** Published results only. */
  results: UnitResult[]
  award: Award
  attendance: number | null
  rules: GradeRule[]
  issued: string
}

/** One course's transcript: the one named, else the latest course. */
export async function transcript(
  ctx: Context,
  studentId: string,
  courseId?: string,
): Promise<Transcript | null> {
  await assertMayRead(ctx, studentId)
  const student = await ctx.db.student.findFirst({
    where: { id: studentId },
    select: { id: true, studentNo: true, name: true, fatherName: true },
  })
  if (!student) return null
  const places = await placesOf(ctx, studentId)
  const batch =
    (courseId && places.find((b) => b.course.id === courseId)) || places[0]
  const mine = places.filter((b) => b.course.id === batch?.course.id)
  const units = (batch?.course.units as string[] | undefined) ?? []
  const [all, rules, attendance] = await Promise.all([
    batch ? studentResults(ctx, studentId, batch.course.id) : [],
    gradeRulesFor(ctx.db),
    studentAttendance(
      ctx,
      studentId,
      mine.map((b) => b.id),
    ).catch(() => null),
  ])
  const results = all.filter((r) => r.published)
  return {
    student,
    programme: batch?.course.programme.name ?? "",
    course: batch?.course.name ?? "",
    courseId: batch?.course.id ?? "",
    courses: [
      ...new Map(places.map((b) => [b.course.id, b.course.name])).entries(),
    ].map(([id, name]) => ({ id, name })),
    batches: mine.map((b) => b.code),
    batch: batch?.code ?? "",
    units,
    totalCredits: batch?.course.credits ?? 0,
    results,
    award: awardFor(results, units.length, rules),
    attendance: attendance?.rate ?? null,
    rules,
    issued: campusToday(),
  }
}

export type TranscriptRow = {
  id: string
  studentNo: string
  name: string
  batch: string
  programme: string
  units: string
  credits: number
  average: number | null
  award: string
}

/** Every student holding a place, with their published standing (desk only). */
export async function transcriptRows(ctx: Context): Promise<TranscriptRow[]> {
  await requireExamDesk(ctx)
  const [students, rules] = await Promise.all([
    ctx.db.student.findMany({
      where: { enrolments: { some: seated } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        studentNo: true,
        name: true,
        enrolments: {
          where: seated,
          orderBy: { enrolledOn: "desc" },
          take: 1,
          select: {
            batch: {
              select: {
                code: true,
                course: {
                  select: {
                    id: true,
                    units: true,
                    programme: { select: { shortName: true } },
                  },
                },
              },
            },
          },
        },
        results: {
          where: { sheet: { status: "PUBLISHED" } },
          select: {
            final: true,
            grade: true,
            passing: true,
            credits: true,
            sheet: {
              select: { unit: true, batch: { select: { courseId: true } } },
            },
          },
        },
      },
    }),
    gradeRulesFor(ctx.db),
  ])
  return students.map((s) => {
    const batch = s.enrolments[0]!.batch
    const units = batch.course.units as string[]
    const ofCourse = s.results.filter(
      (r) => r.sheet.batch.courseId === batch.course.id,
    )
    const results = ofCourse.map((r): UnitResult => ({
      unit: r.sheet.unit,
      unitNo: unitNoOf(units, r.sheet.unit),
      credits: r.credits,
      assessment: "",
      coursework: null,
      exam: null,
      score: Number(r.final),
      grade: r.grade,
      passing: r.passing,
      status: "Published",
      published: true,
    }))
    const a = awardFor(bestResults(results), units.length, rules)
    return {
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      batch: batch.code,
      programme: batch.course.programme.shortName,
      units: `${a.passedUnits} / ${a.totalUnits}`,
      credits: a.creditsEarned,
      average: a.average,
      award: a.award ?? "In progress",
    }
  })
}

/** The signed-in student's results, or a parent's children's: one per course. */
export async function myResults(
  ctx: Context,
): Promise<(Transcript & { all: UnitResult[] })[]> {
  const scope = await resultStudents(ctx)
  if (!scope) return []
  const out: (Transcript & { all: UnitResult[] })[] = []
  for (const id of scope) {
    const latest = await transcript(ctx, id)
    if (!latest) continue
    const others = await Promise.all(
      latest.courses
        .filter((c) => c.id !== latest.courseId)
        .map((c) => transcript(ctx, id, c.id)),
    )
    for (const t of [latest, ...others])
      if (t) out.push({ ...t, all: await studentResults(ctx, id, t.courseId) })
  }
  return out
}

/** Exams in the viewer's scope from today, not cancelled (dashboards, student home). */
export async function upcomingExams(
  ctx: Context,
  { days }: { days: number },
): Promise<ExamRow[]> {
  const today = campusToday()
  const scope =
    ctx.viewer?.role === "student" || ctx.viewer?.role === "parent"
      ? await ownBatches(ctx)
      : await examScope(ctx)
  const rows = await ctx.db.exam.findMany({
    where: {
      // Still to be sat: one being marked or with results is no longer ahead.
      status: "SCHEDULED",
      date: {
        gte: new Date(`${today}T00:00:00Z`),
        lte: new Date(`${addDays(today, days)}T00:00:00Z`),
      },
      ...(scope ? { batchId: { in: scope } } : {}),
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
    include: {
      batch: {
        select: {
          code: true,
          course: { select: { units: true } },
          _count: { select: { enrolments: { where: seated } } },
        },
      },
      room: { select: { name: true } },
      invigilators: { select: { user: { select: { id: true, name: true } } } },
    },
  })
  // One that is already over today is no longer ahead.
  const now = campusClock(new Date()).time
  return (await examRows(ctx, rows)).filter(
    (e) => e.date > today || e.end > now,
  )
}

/** Batches of the students whose results the viewer reads (students, parents). */
async function ownBatches(ctx: Context): Promise<string[]> {
  const students = (await resultStudents(ctx)) ?? []
  const rows = await ctx.db.enrolment.findMany({
    where: { ...seated, studentId: { in: students } },
    select: { batchId: true },
  })
  return [...new Set(rows.map((r) => r.batchId))]
}
