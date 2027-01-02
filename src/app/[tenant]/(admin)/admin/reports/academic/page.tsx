import type { Metadata } from "next"
import { Award, BookCheck, Globe2, Percent } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { GroupedBarChart } from "@/components/charts"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ReportExport } from "@/components/reports/report-export"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { getContext } from "@/server/context/context"
import { academicReport } from "@/server/modules/exams/stats"
import { ReportFilters } from "@/components/reports/report-filters"
import { sittingName } from "@/lib/exam-rules"
import { reportFilter } from "@/lib/report-period"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Academic report" }

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)

type Props = PageProps<"/[tenant]/admin/reports/academic">

async function Report({ searchParams }: Props) {
  const ctx = await getContext()
  const filter = reportFilter(await searchParams)
  const [report, batches] = await Promise.all([
    academicReport(ctx, filter),
    ctx.db.batch.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true },
    }),
  ])
  const sheets = report.sheets.map((s) => {
    const rows = s.rows
    return {
      sheet: s,
      rows,
      pass: rows.filter((r) => r.passing).length,
      avg: rows.length
        ? Math.round(rows.reduce((n, r) => n + r.final, 0) / rows.length)
        : 0,
    }
  })
  const all = sheets.flatMap((s) => s.rows)
  // Results keep their grade's name; one renamed since still gets a column.
  const grades = [
    ...new Set([
      ...report.rules.map((g) => g.grade),
      ...all.map((r) => r.grade),
    ]),
  ]
  const top = [...report.rules].sort((a, b) => b.min - a.min)[0]?.grade
  const share = (n: number, d: number) => (d ? `${pct(n, d)}%` : "—")

  const byProgramme = [...new Set(sheets.map((s) => s.sheet.programme))]
    .map((p) => {
      const rows = sheets
        .filter((s) => s.sheet.programme === p)
        .flatMap((s) => s.rows)
      return {
        programme: p,
        total: rows.length,
        ...Object.fromEntries(
          grades.map((g) => [g, rows.filter((r) => r.grade === g).length]),
        ),
      }
    })
    .filter((p) => p.total > 0)

  const external = report.external
  const externalPass = external.filter(
    (e) => !/not passed/i.test(e.result ?? ""),
  )

  const unitRows = sheets.map((s) => ({
    Batch: s.sheet.batch,
    Unit: `${s.sheet.unitNo}. ${sittingName(s.sheet)}`,
    Published: s.sheet.publishedOn ?? "",
    Students: s.rows.length,
    "Pass rate %": pct(s.pass, s.rows.length),
    "Average %": s.avg,
    ...Object.fromEntries(
      grades.map((g) => [g, s.rows.filter((r) => r.grade === g).length]),
    ),
  }))

  return (
    <>
      <PageHeader
        title="Academic report"
        description="Published unit results only. Grades follow the grade rules."
        actions={
          <ReportExport
            filename="academic-report"
            printTargetId="report"
            sheets={[
              { name: "Units", rows: unitRows },
              {
                name: "External exams",
                rows: external.map((e) => ({
                  Candidate: e.candidate,
                  Exam: e.exam,
                  Date: e.testDate ?? "",
                  Result: e.result ?? "",
                })),
              },
            ]}
          />
        }
      />
      <ReportFilters value={filter} batches={batches} />
      <div id="report" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Units published"
            value={String(sheets.length)}
            icon={BookCheck}
            tone="ocean"
          />
          <StatCard
            label="Pass rate"
            value={share(all.filter((r) => r.passing).length, all.length)}
            icon={Percent}
            tone="success"
            hint={`${all.length} unit results`}
          />
          <StatCard
            label={top ? `Top grade (${top})` : "Top grade"}
            value={share(all.filter((r) => r.grade === top).length, all.length)}
            icon={Award}
          />
          <StatCard
            label="External exam pass rate"
            value={share(externalPass.length, external.length)}
            icon={Globe2}
            hint={`${external.length} results`}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Grades by programme</CardTitle>
            <CardDescription>
              Number of unit results in each band
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GroupedBarChart
              data={byProgramme}
              xKey="programme"
              emptyMessage="Shown once unit results are published."
              series={grades.map((g, i) => ({
                key: g,
                label: g,
                color: `var(--chart-${(i % 5) + 1})`,
              }))}
            />
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <div className="border-b p-4">
            <h2 className="font-semibold">Units</h2>
          </div>
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Batch · unit</TableHead>
                <TableHead>Published</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Pass rate</TableHead>
                <TableHead className="text-right">Average</TableHead>
                {grades.map((g) => (
                  <TableHead key={g} className="text-right">
                    {g.slice(0, 1)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {!sheets.length && (
                <TableRow>
                  <TableCell
                    colSpan={5 + grades.length}
                    className="text-center text-muted-foreground"
                  >
                    No results published for this choice.
                  </TableCell>
                </TableRow>
              )}
              {sheets.map((s) => {
                const rate = pct(s.pass, s.rows.length)
                return (
                  <TableRow key={s.sheet.id}>
                    <TableCell>
                      <p className="font-medium">{s.sheet.batch}</p>
                      <p className="text-xs text-muted-foreground">
                        Unit {s.sheet.unitNo}: {sittingName(s.sheet)}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {s.sheet.publishedOn
                        ? formatDate(s.sheet.publishedOn)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.rows.length}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        rate < 70 && "font-medium text-destructive",
                      )}
                    >
                      {rate}%
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.avg}%
                    </TableCell>
                    {grades.map((g) => (
                      <TableCell key={g} className="text-right tabular-nums">
                        {s.rows.filter((r) => r.grade === g).length}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}

export default function AcademicReportPage(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Report {...props} />
    </Suspense>
  )
}
