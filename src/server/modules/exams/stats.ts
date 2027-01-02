import "server-only"
import type { ExternalExam, GradeRule } from "@/lib/exam-rules"
import { dayAfter, type ReportFilter } from "@/lib/report-period"
import { campusClock, campusInstant } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { listExternal } from "./external"
import { unitNoOf } from "./exams"
import { gradeRulesFor } from "./grades"

// The academic report: published result sheets only.

export type ReportSheet = {
  id: string
  batch: string
  programme: string
  unit: string
  unitNo: number
  attempt: number
  publishedOn: string | null
  rows: { grade: string; final: number; passing: boolean }[]
}

export type AcademicReport = {
  sheets: ReportSheet[]
  rules: GradeRule[]
  external: ExternalExam[]
}

/** Results published in the period, of one batch or all; external exams by test date. */
export async function academicReport(
  ctx: Context,
  { batchId, from, to }: ReportFilter = {},
): Promise<AcademicReport> {
  await requirePermission(ctx, "reports", "view")
  const [sheets, rules] = await Promise.all([
    ctx.db.resultSheet.findMany({
      where: {
        status: "PUBLISHED",
        ...(batchId ? { batchId } : {}),
        ...(from || to
          ? {
              publishedAt: {
                ...(from ? { gte: campusInstant(from, "00:00") } : {}),
                ...(to ? { lt: campusInstant(dayAfter(to), "00:00") } : {}),
              },
            }
          : {}),
      },
      orderBy: { publishedAt: "desc" },
      include: {
        results: { select: { grade: true, final: true, passing: true } },
        batch: {
          select: {
            code: true,
            course: {
              select: {
                units: true,
                programme: { select: { shortName: true } },
              },
            },
          },
        },
      },
    }),
    gradeRulesFor(ctx.db),
  ])
  const external = await listExternal(ctx).catch(() => [])
  const inBatch = batchId
    ? new Set(
        (
          await ctx.db.enrolment.findMany({
            where: { batchId, status: { not: "CANCELLED" } },
            select: { studentId: true },
          })
        ).map((e) => e.studentId),
      )
    : null
  return {
    sheets: sheets.map((s) => ({
      id: s.id,
      batch: s.batch.code,
      programme: s.batch.course.programme.shortName,
      unit: s.unit,
      unitNo: unitNoOf(s.batch.course.units, s.unit),
      attempt: s.attempt,
      publishedOn: s.publishedAt ? campusClock(s.publishedAt).date : null,
      rows: s.results.map((r) => ({
        grade: r.grade,
        final: Number(r.final),
        passing: r.passing,
      })),
    })),
    rules,
    external: external.filter(
      (e) =>
        e.status === "Result received" &&
        (!inBatch || (!!e.studentId && inBatch.has(e.studentId))) &&
        (!from || (!!e.testDate && e.testDate >= from)) &&
        (!to || (!!e.testDate && e.testDate <= to)),
    ),
  }
}

/** Every published unit result, one row each (custom export). */
export async function unitResultsExport(ctx: Context) {
  await requirePermission(ctx, "exams", "full")
  const rows = await ctx.db.result.findMany({
    where: { sheet: { status: "PUBLISHED" } },
    orderBy: [{ sheet: { publishedAt: "desc" } }, { student: { name: "asc" } }],
    include: {
      student: { select: { studentNo: true, name: true } },
      sheet: {
        select: {
          unit: true,
          attempt: true,
          publishedAt: true,
          batch: {
            select: { code: true, course: { select: { name: true } } },
          },
        },
      },
    },
  })
  return rows.map((r) => ({
    "Student ID": r.student.studentNo,
    Name: r.student.name,
    Course: r.sheet.batch.course.name,
    Batch: r.sheet.batch.code,
    Unit: r.sheet.unit,
    Attempt: r.sheet.attempt,
    "Coursework %": Number(r.coursework),
    "Exam %": r.exam === null ? "Absent" : Number(r.exam),
    "Result %": Number(r.final),
    Grade: r.grade,
    Passed: r.passing ? "Yes" : "No",
    Published: r.sheet.publishedAt ? campusClock(r.sheet.publishedAt).date : "",
  }))
}
