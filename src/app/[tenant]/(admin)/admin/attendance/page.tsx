import type { Metadata } from "next"
import { Suspense } from "react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LowAttendanceList } from "@/components/schedule/low-attendance-list"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import {
  LOW_ATTENDANCE_LIMIT as LIMIT,
  attendanceOverview,
  lowAttendance,
} from "@/server/modules/schedule/attendance-stats"

export const metadata: Metadata = { title: "Attendance" }

const pct = (n: number | null) => (n === null ? "—" : `${n}%`)

async function Attendance() {
  const ctx = await getContext()
  const [overview, low] = await Promise.all([
    attendanceOverview(ctx),
    lowAttendance(ctx),
  ])
  const marked = overview.batches.filter((b) => b.sessions > 0)

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall attendance"
          value={pct(overview.overall)}
          icon={CalendarCheck}
          tone={
            overview.overall !== null && overview.overall < LIMIT
              ? "danger"
              : "success"
          }
        />
        <StatCard
          label="Classes marked"
          value={String(overview.classesMarked)}
          icon={ClipboardCheck}
          tone="ocean"
        />
        <StatCard
          label={`Below ${LIMIT}%`}
          value={String(low.length)}
          icon={AlertTriangle}
          tone="warning"
        />
        <StatCard
          label="Absences this week"
          value={String(overview.absencesThisWeek)}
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
            {marked.length > 0 && (
              <GroupedBarChart
                data={marked.map((b) => ({
                  batch: b.code,
                  attendance: b.rate ?? 0,
                }))}
                xKey="batch"
                className="h-56"
                series={[{ key: "attendance", label: "Attendance %" }]}
              />
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead className="text-right">Classes</TableHead>
                  <TableHead>Attendance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.batches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <Link
                        href={`/admin/batches/${b.id}`}
                        className="font-medium hover:text-ocean-500"
                      >
                        {b.code}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {b.course}
                      </p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {b.sessions}
                    </TableCell>
                    <TableCell>
                      {b.rate !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                b.rate < LIMIT
                                  ? "bg-destructive"
                                  : "bg-success",
                              )}
                              style={{ width: `${b.rate}%` }}
                            />
                          </div>
                          <span
                            className={cn(
                              "text-xs tabular-nums",
                              b.rate < LIMIT && "font-medium text-destructive",
                            )}
                          >
                            {b.rate}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          No attendance yet
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!overview.batches.length && (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-20 text-center text-muted-foreground"
                    >
                      No running batches.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Low attendance</CardTitle>
            <CardDescription>
              Students below the {LIMIT}% warning limit.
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

export default function AttendancePage() {
  return (
    <>
      <PageHeader
        title="Attendance"
        description={`Attendance by batch since each batch started. Students below ${LIMIT}% get a warning.`}
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Attendance />
      </Suspense>
    </>
  )
}
