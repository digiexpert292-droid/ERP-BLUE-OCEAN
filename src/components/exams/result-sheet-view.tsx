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
import { PersonCell } from "@/components/shared/person-cell"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/documents"
import { SheetActions } from "@/components/exams/results"
import { sittingName } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import type { SheetView } from "@/server/modules/exams/results"

/** One unit's result sheet, for the office and for the batch's trainers. */
export function ResultSheetView({
  sheet,
  base,
}: {
  sheet: SheetView
  /** The portal's exam pages. */
  base: "/admin/exams" | "/trainer/exams"
}) {
  const rows = sheet.rows
  const weight = sheet.weight ?? 40
  const passing = rows.filter((r) => r.passing).length
  const avg = rows.length
    ? Math.round(rows.reduce((n, r) => n + r.final, 0) / rows.length)
    : 0

  return (
    <>
      <ProfileHeader
        backHref={`${base}/results`}
        backLabel="Results"
        icon={FileCheck2}
        title={`Unit ${sheet.unitNo}: ${sittingName(sheet)}`}
        subtitle={`${sheet.batch} · ${sheet.course}`}
        meta={[
          { icon: UserRound, label: `Sent by ${sheet.submittedBy}` },
          ...(sheet.publishedOn
            ? [
                {
                  icon: CalendarDays,
                  label: `Published ${formatDate(sheet.publishedOn)}`,
                },
              ]
            : []),
          ...(sheet.approvedBy
            ? [{ icon: UserRound, label: `Approved by ${sheet.approvedBy}` }]
            : []),
        ]}
        actions={
          <SheetActions
            id={sheet.id}
            status={sheet.status}
            canReview={sheet.canReview}
            canPublish={sheet.canPublish}
            students={rows.length}
            resit={
              sheet.canReview && sheet.resitFor > 0
                ? {
                    students: sheet.resitFor,
                    href: `${base}?${new URLSearchParams({
                      batch: sheet.batchId,
                      unit: sheet.unit,
                      resit: "1",
                    })}`,
                  }
                : undefined
            }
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
            Unit result = {100 - weight}% coursework + {weight}% exam
          </span>
          {sheet.status !== "Published" &&
            sheet.rules.map((g) => (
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
              const s = { id: r.studentId, name: r.name, no: r.studentNo }
              return (
                <TableRow key={r.studentId}>
                  <TableCell>
                    <PersonCell
                      name={s.name}
                      sub={s.no}
                      href={
                        base === "/admin/exams"
                          ? `/admin/students/${s.id}`
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.coursework}%
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.exam !== null ? (
                      `${r.exam}%`
                    ) : (
                      <span className="text-muted-foreground">Absent</span>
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
