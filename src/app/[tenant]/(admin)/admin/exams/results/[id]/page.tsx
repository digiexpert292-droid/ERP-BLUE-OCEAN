import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import {
  Award,
  CalendarDays,
  FileCheck2,
  Percent,
  UserRound,
  Users,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PersonCell } from "@/components/shared/person-cell"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/documents"
import { SheetActions } from "@/components/exams/results"
import { batchById } from "@/lib/mock/academics"
import {
  examById,
  gradeRules,
  resultSheets,
  sheetById,
  sheetRows,
} from "@/lib/mock/exams"
import { studentById } from "@/lib/mock/people"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return resultSheets.map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/exams/results/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: sheetById(id)?.unit ?? "Result sheet" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const sheet = sheetById(id)
  if (!sheet) notFound()
  const batch = batchById(sheet.batchId)
  const exam = examById(sheet.examId)!
  const rows = sheetRows(sheet)
  const passing = rows.filter((r) => r.passing).length
  const avg = rows.length
    ? Math.round(rows.reduce((n, r) => n + r.final, 0) / rows.length)
    : 0

  return (
    <>
      <ProfileHeader
        backHref="/admin/exams/results"
        backLabel="Results"
        icon={FileCheck2}
        title={`Unit ${sheet.unitNo}: ${sheet.unit}`}
        subtitle={`${batch.code} result sheet`}
        meta={[
          { icon: UserRound, label: `Sent by ${sheet.submittedBy}` },
          { icon: CalendarDays, label: `Exam ${formatDate(exam.date)}` },
          ...(sheet.approvedBy
            ? [{ icon: UserRound, label: `Approved by ${sheet.approvedBy}` }]
            : []),
        ]}
        actions={
          <SheetActions
            initial={sheet.status}
            label={`${batch.code} · ${sheet.unit}`}
          />
        }
      />
      {sheet.returnNote && sheet.status === "Returned" && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          Returned: {sheet.returnNote}
        </p>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Students" value={String(rows.length)} icon={Users} />
        <StatCard
          label="Pass rate"
          value={`${rows.length ? Math.round((passing / rows.length) * 100) : 0}%`}
          icon={Percent}
          tone={
            passing / Math.max(1, rows.length) >= 0.7 ? "success" : "warning"
          }
          hint={`${rows.length - passing} referred`}
        />
        <StatCard label="Average" value={`${avg}%`} icon={Award} tone="ocean" />
      </div>
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-b p-4 text-xs text-muted-foreground">
          <span>
            Unit result = {100 - exam.weight}% coursework + {exam.weight}% exam
          </span>
          {gradeRules.map((g) => (
            <span key={g.grade}>
              {g.grade} {g.min}+
            </span>
          ))}
        </div>
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead className="text-right">Coursework</TableHead>
              <TableHead className="text-right">Exam</TableHead>
              <TableHead className="text-right">Unit result</TableHead>
              <TableHead>Grade</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const s = studentById(r.studentId)!
              return (
                <TableRow key={r.studentId}>
                  <TableCell>
                    <PersonCell
                      name={s.name}
                      sub={s.id}
                      href={`/admin/students/${s.id}`}
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.coursework}%
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.exam !== null ? (
                      `${r.exam}%`
                    ) : (
                      <span className="text-muted-foreground">
                        {sheet.status === "Draft" ? "—" : "Absent"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium tabular-nums",
                      !r.passing && "text-destructive",
                    )}
                  >
                    {r.final}%
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.grade} tone={gradeTone[r.grade]} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}

export default function ResultSheetPage({
  params,
}: PageProps<"/[tenant]/admin/exams/results/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
