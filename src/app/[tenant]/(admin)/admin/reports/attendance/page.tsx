import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { CalendarCheck, Clock, UserCheck, UserX } from "lucide-react"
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
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { AttendanceByProgrammeChart } from "@/components/dashboard/admin-charts"
import { ReportExport } from "@/components/reports/report-export"
import { ReportFilters } from "@/components/reports/report-filters"
import { reportFilter } from "@/lib/report-period"
import { campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { attendanceMonth } from "@/server/modules/hr/attendance"
import {
  LOW_ATTENDANCE_LIMIT as LOW_ATTENDANCE,
  attendanceOverview,
  lowAttendance,
} from "@/server/modules/schedule/attendance-stats"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Attendance report" }

type Props = PageProps<"/[tenant]/admin/reports/attendance">

async function AttendanceReportPageContent({ searchParams }: Props) {
  // Staff rows show only to people who may see HR ("staff" view).
  const ctx = await getContext()
  const filter = reportFilter(await searchParams)
  const today = campusToday()
  // Staff are shown for one month: the one the period ends in.
  const month = (filter.to && filter.to < today ? filter.to : today).slice(0, 7)
  const monthName = formatDate(`${month}-01`, {
    month: "long",
    year: "numeric",
  })
  const [overview, low, seesStaff, choices] = await Promise.all([
    attendanceOverview(ctx, filter),
    lowAttendance(ctx, LOW_ATTENDANCE, filter),
    canDo(ctx, "staff", "view"),
    ctx.db.batch.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true },
    }),
  ])
  const { batches } = overview
  const overall = overview.overall ?? 0
  // Programme average weighs each marked batch equally.
  const byProgramme = [...new Set(batches.map((b) => b.programme))]
    .map((programme) => {
      const rates = batches
        .filter((b) => b.programme === programme && b.rate !== null)
        .map((b) => b.rate!)
      return {
        programme,
        attendance: rates.length
          ? Math.round(rates.reduce((n, r) => n + r, 0) / rates.length)
          : 0,
      }
    })
    .filter((p) => p.attendance > 0)
  const staff = seesStaff
    ? (await attendanceMonth(ctx, month)).filter(
        (s) => s.payBasis === "Monthly",
      )
    : []
  const staffDays = staff.reduce((n, s) => n + s.present + s.late, 0)
  const staffPossible = staff.reduce(
    (n, s) => n + s.present + s.late + s.absent,
    0,
  )

  return (
    <>
      <PageHeader
        title="Attendance report"
        description={`Students from the classes marked${seesStaff ? "; staff from check-ins in one month" : ""}. Warning limit ${LOW_ATTENDANCE}%.`}
        actions={
          <ReportExport
            filename="attendance-report"
            printTargetId="report"
            sheets={[
              {
                name: "Batches",
                rows: batches.map((b) => ({
                  Batch: b.code,
                  Programme: b.programme,
                  Sessions: b.sessions,
                  "Attendance %": b.rate ?? "",
                  Students: b.students,
                  [`Below ${LOW_ATTENDANCE}%`]: b.low,
                })),
              },
              ...(seesStaff
                ? [
                    {
                      name: `Staff ${month}`,
                      rows: staff.map((s) => ({
                        Name: s.name,
                        Present: s.present,
                        Late: s.late,
                        Absent: s.absent,
                        "On leave": s.onLeave,
                        Hours: s.hoursWorked,
                      })),
                    },
                  ]
                : []),
            ]}
          />
        }
      />
      <ReportFilters value={filter} batches={choices} />
      <div id="report" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Student attendance"
            value={overview.overall === null ? "—" : `${overall}%`}
            icon={CalendarCheck}
            tone="success"
          />
          <StatCard
            label={`Below ${LOW_ATTENDANCE}%`}
            value={String(low.length)}
            icon={UserX}
            tone="danger"
            hint="students"
          />
          {seesStaff && (
            <>
              <StatCard
                label="Staff attendance"
                value={
                  staffPossible
                    ? `${Math.round((staffDays / staffPossible) * 100)}%`
                    : "—"
                }
                icon={UserCheck}
                tone="ocean"
                hint={`${monthName}, leave excluded`}
              />
              <StatCard
                label="Late check-ins"
                value={String(staff.reduce((n, s) => n + s.late, 0))}
                icon={Clock}
                tone="warning"
                hint={monthName}
              />
            </>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>By programme</CardTitle>
              <CardDescription>Average of student attendance</CardDescription>
            </CardHeader>
            <CardContent>
              <AttendanceByProgrammeChart data={byProgramme} />
            </CardContent>
          </Card>
          <Card className="gap-0 py-0 lg:col-span-2">
            <div className="border-b p-4">
              <h2 className="font-semibold">By batch</h2>
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                  <TableHead className="text-right">
                    Below {LOW_ATTENDANCE}%
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <p className="font-medium">{b.code}</p>
                      <p className="max-w-64 truncate text-xs text-muted-foreground">
                        {b.course}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {b.sessions}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium tabular-nums",
                        b.rate !== null &&
                          b.rate < LOW_ATTENDANCE &&
                          "text-destructive",
                      )}
                    >
                      {b.rate !== null ? `${b.rate}%` : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {b.low} / {b.students}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>

        {seesStaff && (
          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <h2 className="font-semibold">Staff in {monthName}</h2>
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead className="text-right">Present</TableHead>
                  <TableHead className="text-right">Late</TableHead>
                  <TableHead className="text-right">Absent</TableHead>
                  <TableHead className="text-right">On leave</TableHead>
                  <TableHead className="text-right">Hours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!staff.length && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground"
                    >
                      No staff check-ins in {monthName}.
                    </TableCell>
                  </TableRow>
                )}
                {staff.map((s) => (
                  <TableRow key={s.userId}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.present}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        s.late >= 3 && "text-warning",
                      )}
                    >
                      {s.late}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.absent}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.onLeave}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.hoursWorked} h
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </>
  )
}

export default function AttendanceReportPage(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <AttendanceReportPageContent {...props} />
    </Suspense>
  )
}
