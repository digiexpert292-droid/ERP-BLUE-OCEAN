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
import { courseById, programmeOf } from "@/lib/mock/academics"
import { attendanceSummary, attendees } from "@/lib/mock/hr"
import { LOW_ATTENDANCE, attendanceByProgramme } from "@/lib/mock/insights"
import { studentsInBatch } from "@/lib/mock/people"
import { batchAttendance, runningBatches } from "@/lib/mock/sessions"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Attendance report" }

export default function AttendanceReportPage() {
  const batches = runningBatches.map((b) => {
    const roster = studentsInBatch(b.id).filter(
      (s) => s.status !== "Withdrawn" && s.attendance > 0,
    )
    return {
      batch: b,
      ...batchAttendance(b.id),
      students: roster.length,
      low: roster.filter((s) => s.attendance < LOW_ATTENDANCE).length,
    }
  })
  const marked = batches.filter((b) => b.sessions > 0)
  const overall = marked.length
    ? Math.round(marked.reduce((n, b) => n + b.rate, 0) / marked.length)
    : 0
  const staff = attendees.map((e) => ({ e, ...attendanceSummary(e.id) }))
  const staffDays = staff.reduce((n, s) => n + s.present + s.late, 0)
  const staffPossible = staff.reduce(
    (n, s) => n + s.present + s.late + s.absent,
    0,
  )

  return (
    <>
      <PageHeader
        title="Attendance report"
        description={`Students from completed class sessions; staff from check-ins this month. Warning limit ${LOW_ATTENDANCE}%.`}
        actions={
          <ReportExport
            filename="attendance-report"
            printTargetId="report"
            sheets={[
              {
                name: "Batches",
                rows: batches.map((b) => ({
                  Batch: b.batch.code,
                  Programme: programmeOf(b.batch.courseId).short,
                  Sessions: b.sessions,
                  "Attendance %": b.rate,
                  Students: b.students,
                  [`Below ${LOW_ATTENDANCE}%`]: b.low,
                })),
              },
              {
                name: "Staff",
                rows: staff.map((s) => ({
                  Name: s.e.name,
                  Present: s.present,
                  Late: s.late,
                  Absent: s.absent,
                  "On leave": s.leave,
                  Hours: s.hours,
                })),
              },
            ]}
          />
        }
      />
      <div id="report" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Student attendance"
            value={`${overall}%`}
            icon={CalendarCheck}
            tone="success"
          />
          <StatCard
            label={`Below ${LOW_ATTENDANCE}%`}
            value={String(batches.reduce((n, b) => n + b.low, 0))}
            icon={UserX}
            tone="danger"
            hint="students"
          />
          <StatCard
            label="Staff attendance"
            value={`${staffPossible ? Math.round((staffDays / staffPossible) * 100) : 0}%`}
            icon={UserCheck}
            tone="ocean"
            hint="this month, leave excluded"
          />
          <StatCard
            label="Late check-ins"
            value={String(staff.reduce((n, s) => n + s.late, 0))}
            icon={Clock}
            tone="warning"
            hint="this month"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>By programme</CardTitle>
              <CardDescription>Average of student attendance</CardDescription>
            </CardHeader>
            <CardContent>
              <AttendanceByProgrammeChart data={attendanceByProgramme()} />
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
                  <TableRow key={b.batch.id}>
                    <TableCell>
                      <p className="font-medium">{b.batch.code}</p>
                      <p className="max-w-64 truncate text-xs text-muted-foreground">
                        {courseById(b.batch.courseId).name}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {b.sessions}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium tabular-nums",
                        b.sessions &&
                          b.rate < LOW_ATTENDANCE &&
                          "text-destructive",
                      )}
                    >
                      {b.sessions ? `${b.rate}%` : "—"}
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

        <Card className="gap-0 py-0">
          <div className="border-b p-4">
            <h2 className="font-semibold">Staff this month</h2>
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
              {staff.map((s) => (
                <TableRow key={s.e.id}>
                  <TableCell className="font-medium">{s.e.name}</TableCell>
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
                    {s.leave}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.hours} h
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}
