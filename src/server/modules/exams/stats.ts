import "server-only"
import type { ExternalExam, GradeRule } from "@/lib/exam-rules"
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
  publishedOn: string | null
  rows: { grade: string; final: number; passing: boolean }[]
}

export type AcademicReport = {
  sheets: ReportSheet[]
  rules: GradeRule[]
  external: ExternalExam[]
}

export async function academicReport(ctx: Context): Promise<AcademicReport> {
  await requirePermission(ctx, "reports", "view")
  const [sheets, rules] = await Promise.all([
    ctx.db.resultSheet.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      include: {
        results: { select: { grade: true, final: true } },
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
  const passing = new Set(rules.filter((r) => r.passing).map((r) => r.grade))
  const external = await listExternal(ctx).catch(() => [])
  return {
    sheets: sheets.map((s) => ({
      id: s.id,
      batch: s.batch.code,
      programme: s.batch.course.programme.shortName,
      unit: s.unit,
      unitNo: unitNoOf(s.batch.course.units, s.unit),
      publishedOn: s.publishedAt?.toISOString().slice(0, 10) ?? null,
      rows: s.results.map((r) => ({
        grade: r.grade,
        final: Number(r.final),
        passing: passing.has(r.grade),
      })),
    })),
    rules,
    external: external.filter((e) => e.status === "Result received"),
  }
}
