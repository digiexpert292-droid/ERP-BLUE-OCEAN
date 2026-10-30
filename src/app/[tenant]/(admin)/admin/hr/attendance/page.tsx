import type { Metadata } from "next"
import Link from "next/link"
import { Clock, Plane, UserCheck, UserX } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
import { AttendanceToday } from "@/components/hr/attendance-today"
import {
  ATTENDANCE_FROM,
  NOW,
  TEACHING_LOAD,
  attendanceSummary,
  attendees,
  employees,
  hoursTaught,
  isWorkingDay,
  lateBy,
  leaveRequests,
  payrollMonths,
  staffAttendance,
} from "@/lib/mock/hr"
import { TODAY, addDays, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Staff attendance" }

const cell = {
  Present: "bg-success/15 text-success",
  Late: "bg-warning/15 text-warning",
  Absent: "bg-destructive/15 text-destructive",
  "On leave": "bg-ocean-500/15 text-ocean-600 dark:text-wave-400",
} as const
const letter = {
  Present: "P",
  Late: "L",
  Absent: "A",
  "On leave": "V",
} as const

export default function StaffAttendancePage() {
  const today = attendees.map((e) => {
    const row = staffAttendance.find(
      (a) => a.employeeId === e.id && a.date === TODAY,
    )
    const leave = leaveRequests.find(
      (l) =>
        l.employeeId === e.id &&
        l.status === "Approved" &&
        l.from <= TODAY &&
        l.to >= TODAY,
    )
    return {
      employeeId: e.id,
      name: e.name,
      designation: e.designation,
      checkIn: row?.checkIn,
      checkOut: row?.checkOut,
      status: (row?.status ?? "Not in yet") as
        "Present" | "Late" | "On leave" | "Not in yet" | "Absent",
      lateBy: row?.checkIn ? lateBy(row.checkIn) : 0,
      leaveNote: leave
        ? `${leave.type} leave until ${formatDate(leave.to, { day: "numeric", month: "short" })}`
        : undefined,
    }
  })
  const days: string[] = []
  for (let d = ATTENDANCE_FROM; d <= TODAY; d = addDays(d, 1))
    if (isWorkingDay(d)) days.push(d)
  const trainers = employees.filter((e) => e.kind === "Trainer")
  const months = payrollMonths.slice(-4)

  return (
    <>
      <PageHeader
        title="Staff attendance"
        description="Check-in and check-out for staff and full-time trainers; class hours taught for every trainer."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="In today"
          value={`${today.filter((t) => t.checkIn).length} / ${today.length}`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Late today"
          value={String(today.filter((t) => t.status === "Late").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="On leave"
          value={String(today.filter((t) => t.status === "On leave").length)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Not in yet"
          value={String(today.filter((t) => t.status === "Not in yet").length)}
          icon={UserX}
          tone="danger"
        />
      </div>

      <Tabs defaultValue="today">
        <TabsList className="mb-4">
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="month">October register</TabsTrigger>
          <TabsTrigger value="hours">Hours taught</TabsTrigger>
        </TabsList>

        <TabsContent value="today">
          <AttendanceToday initial={today} now={NOW} />
        </TabsContent>

        <TabsContent value="month">
          <Card className="gap-0 py-0">
            <div className="flex flex-wrap gap-3 border-b p-4 text-xs">
              {Object.entries(letter).map(([k, l]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      "grid size-5 place-items-center rounded font-semibold",
                      cell[k as keyof typeof cell],
                    )}
                  >
                    {l}
                  </span>
                  {k}
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
                      Person
                    </th>
                    {days.map((d) => (
                      <th
                        key={d}
                        className="px-0.5 py-2 text-center font-medium"
                      >
                        {Number(d.slice(8))}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-right font-medium">Late</th>
                    <th className="px-3 py-2 text-right font-medium">Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {attendees.map((e) => {
                    const sum = attendanceSummary(e.id)
                    return (
                      <tr key={e.id} className="border-t">
                        <td className="sticky left-0 z-10 bg-card px-3 py-1.5 font-medium whitespace-nowrap">
                          <Link
                            href={
                              e.kind === "Staff"
                                ? `/admin/staff/${e.id}`
                                : `/admin/trainers/${e.id}`
                            }
                            className="hover:text-ocean-500 dark:hover:text-wave-400"
                          >
                            {e.name}
                          </Link>
                        </td>
                        {days.map((d) => {
                          const a = staffAttendance.find(
                            (x) => x.employeeId === e.id && x.date === d,
                          )
                          return (
                            <td key={d} className="px-0.5 py-1.5 text-center">
                              {a ? (
                                <span
                                  title={`${formatDate(d)} · ${a.status}${a.checkIn ? ` · ${a.checkIn}–${a.checkOut ?? "…"}` : ""}`}
                                  className={cn(
                                    "mx-auto grid size-5 place-items-center rounded font-semibold",
                                    cell[a.status],
                                  )}
                                >
                                  {letter[a.status]}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">·</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {sum.late}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {sum.hours} h
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="hours">
          <Card className="gap-0 py-0">
            <div className="border-b p-4 text-sm text-muted-foreground">
              Hours come from completed class sessions. Full-time trainers teach{" "}
              {TEACHING_LOAD} h a month within their salary; extra hours and
              visiting trainers are paid per hour.
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Trainer</TableHead>
                  <TableHead>Basis</TableHead>
                  {months.map((m) => (
                    <TableHead key={m} className="text-right">
                      {formatDate(`${m}-01`, { month: "short" })}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {trainers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link
                        href={`/admin/trainers/${t.id}`}
                        className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                      >
                        {t.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {t.payBasis === "Hourly"
                        ? `Hourly · PKR ${t.rate!.toLocaleString("en-US")}`
                        : "Salary"}
                    </TableCell>
                    {months.map((m) => {
                      const h = hoursTaught(t.id, m)
                      return (
                        <TableCell
                          key={m}
                          className={cn(
                            "text-right tabular-nums",
                            t.payBasis === "Monthly" &&
                              h > TEACHING_LOAD &&
                              "font-medium text-success",
                          )}
                        >
                          {h} h
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
