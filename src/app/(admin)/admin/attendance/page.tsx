import type { Metadata } from "next"
import Link from "next/link"
import {
  AlertTriangle,
  CalendarCheck,
  ClipboardCheck,
  UserX,
} from "lucide-react"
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
import {
  LowAttendanceList,
  type LowAttendanceRow,
} from "@/components/schedule/low-attendance-list"
import { batchById, courseById } from "@/lib/mock/academics"
import { guardianById, students } from "@/lib/mock/people"
import {
  attendanceFor,
  batchAttendance,
  runningBatches,
  sessions,
} from "@/lib/mock/sessions"
import { TODAY, addDays, startOfWeek } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Attendance" }

/** Plan default warning limit; becomes a setting in Step 10. */
const LIMIT = 75

export default function AttendancePage() {
  const byBatch = runningBatches.map((b) => ({
    batch: b,
    ...batchAttendance(b.id),
  }))
  const marked = byBatch.filter((b) => b.sessions > 0)
  const overall = Math.round(
    marked.reduce((n, b) => n + b.rate, 0) / Math.max(marked.length, 1),
  )
  const weekStart = startOfWeek(TODAY)
  const weekAbsences = sessions
    .filter(
      (s) =>
        s.status === "Completed" &&
        s.date >= weekStart &&
        s.date <= addDays(weekStart, 6),
    )
    .reduce(
      (n, s) => n + attendanceFor(s).filter((r) => r.mark === "Absent").length,
      0,
    )

  const low: LowAttendanceRow[] = students
    .filter(
      (s) =>
        s.attendance > 0 && s.attendance < LIMIT && s.status !== "Withdrawn",
    )
    .sort((a, b) => a.attendance - b.attendance)
    .map((s) => ({
      id: s.id,
      name: s.name,
      batch: batchById(s.batchId).code,
      rate: s.attendance,
      guardian: guardianById(s.guardianId)?.name ?? "—",
    }))

  return (
    <>
      <PageHeader
        title="Attendance"
        description={`Attendance by batch over the last four weeks. Students below ${LIMIT}% get a warning.`}
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall attendance"
          value={`${overall}%`}
          icon={CalendarCheck}
          tone={overall < LIMIT ? "danger" : "success"}
        />
        <StatCard
          label="Classes marked"
          value={String(
            sessions.filter((s) => s.status === "Completed").length,
          )}
          icon={ClipboardCheck}
          tone="ocean"
          hint="last 4 weeks"
        />
        <StatCard
          label={`Below ${LIMIT}%`}
          value={String(low.length)}
          icon={AlertTriangle}
          tone="warning"
        />
        <StatCard
          label="Absences this week"
          value={String(weekAbsences)}
          icon={UserX}
          tone="danger"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>By batch</CardTitle>
            <CardDescription>
              Present and late count as attended; excused absences are left out.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <GroupedBarChart
              data={marked.map((b) => ({
                batch: b.batch.code.replace(/^(BTEC L3|HNC|HND|L7) /, ""),
                attendance: b.rate,
              }))}
              xKey="batch"
              className="h-56"
              series={[{ key: "attendance", label: "Attendance %" }]}
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead className="text-right">Classes</TableHead>
                  <TableHead>Attendance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byBatch.map(({ batch, sessions: n, rate }) => (
                  <TableRow key={batch.id}>
                    <TableCell>
                      <Link
                        href={`/admin/batches/${batch.id}`}
                        className="font-medium hover:text-ocean-500"
                      >
                        {batch.code}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {courseById(batch.courseId).name}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {n}
                    </TableCell>
                    <TableCell>
                      {n ? (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                rate < LIMIT ? "bg-destructive" : "bg-success",
                              )}
                              style={{ width: `${rate}%` }}
                            />
                          </div>
                          <span
                            className={cn(
                              "text-xs tabular-nums",
                              rate < LIMIT && "font-medium text-destructive",
                            )}
                          >
                            {rate}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          No classes yet
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Low attendance</CardTitle>
            <CardDescription>
              Alerts go to the student, guardian and coordinator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LowAttendanceList rows={low} limit={LIMIT} />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
