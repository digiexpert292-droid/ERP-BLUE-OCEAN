import type { Metadata } from "next"
import { Suspense } from "react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { AttendanceToday } from "@/components/hr/attendance-today"
import { TEACHING_LOAD, monthStart, type StaffMark } from "@/lib/hr-rules"
import { addDays, campusClock, campusToday, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  attendanceMonth,
  attendanceToday,
  officeHours,
} from "@/server/modules/hr/attendance"

export const metadata: Metadata = { title: "Staff attendance" }

const cell: Record<StaffMark, string> = {
  Present: "bg-success/15 text-success",
  Late: "bg-warning/15 text-warning",
  "Half day": "bg-warning/15 text-warning",
  Absent: "bg-destructive/15 text-destructive",
  "On leave": "bg-ocean-500/15 text-ocean-600 dark:text-wave-400",
  Holiday: "bg-muted text-muted-foreground",
}
const letter: Record<StaffMark, string> = {
  Present: "P",
  Late: "L",
  "Half day": "H",
  Absent: "A",
  "On leave": "V",
  Holiday: "—",
}

const previousMonth = (month: string) =>
  addDays(monthStart(month), -1).slice(0, 7)

async function Attendance() {
  const ctx = await getContext()
  const today = campusToday()
  const now = campusClock(new Date()).time
  const month = today.slice(0, 7)
  const months = [month]
  for (let i = 0; i < 3; i++) months.unshift(previousMonth(months[0]!))
  const [rows, canEdit, office, ...byMonth] = await Promise.all([
    attendanceToday(ctx),
    canDo(ctx, "staff", "full"),
    officeHours(ctx.db, ctx.tenantId),
    ...months.map((m) => attendanceMonth(ctx, m)),
  ])
  const current = byMonth.at(-1)!
  const register = current.filter((r) => r.payBasis === "Monthly")
  const trainers = current.filter((r) => r.kind === "Trainer")
  const days: string[] = []
  for (let d = monthStart(month); d <= today; d = addDays(d, 1)) days.push(d)
  const hoursFor = (userId: string, i: number) =>
    byMonth[i]!.find((r) => r.userId === userId)?.hoursTaught ?? 0

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="In today"
          value={`${rows.filter((t) => t.checkIn).length} / ${rows.length}`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Late today"
          value={String(rows.filter((t) => t.status === "Late").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="On leave"
          value={String(rows.filter((t) => t.status === "On leave").length)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Not in yet"
          value={String(rows.filter((t) => t.status === "Not in yet").length)}
          icon={UserX}
          tone="danger"
        />
      </div>

      <Tabs defaultValue="today">
        <TabsList className="mb-4">
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="month">
            {formatDate(monthStart(month), { month: "long" })} register
          </TabsTrigger>
          <TabsTrigger value="hours">Hours taught</TabsTrigger>
        </TabsList>

        <TabsContent value="today">
          <AttendanceToday
            office={office}
            rows={rows}
            today={today}
            now={now}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="month">
          {register.length ? (
            <Card className="gap-0 py-0">
              <div className="flex flex-wrap gap-3 border-b p-4 text-xs">
                {(Object.keys(letter) as StaffMark[]).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "grid size-5 place-items-center rounded font-semibold",
                        cell[k],
                      )}
                    >
                      {letter[k]}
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
                      <th className="px-3 py-2 text-right font-medium">
                        Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {register.map((e) => (
                      <tr key={e.userId} className="border-t">
                        <td className="sticky left-0 z-10 bg-card px-3 py-1.5 font-medium whitespace-nowrap">
                          <Link
                            href={e.href}
                            className="hover:text-ocean-500 dark:hover:text-wave-400"
                          >
                            {e.name}
                          </Link>
                        </td>
                        {days.map((d) => {
                          const mark = e.days[d]
                          return (
                            <td key={d} className="px-0.5 py-1.5 text-center">
                              {mark ? (
                                <span
                                  title={`${formatDate(d)} · ${mark}`}
                                  className={cn(
                                    "mx-auto grid size-5 place-items-center rounded font-semibold",
                                    cell[mark],
                                  )}
                                >
                                  {letter[mark]}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">·</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {e.late}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {e.hoursWorked} h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <EmptyState title="No one on the register yet" />
          )}
        </TabsContent>

        <TabsContent value="hours">
          <Card className="gap-0 py-0">
            <div className="border-b p-4 text-sm text-muted-foreground">
              Hours come from completed class sessions. Full-time trainers teach{" "}
              {TEACHING_LOAD} h a month within their salary; extra hours and
              visiting trainers are paid per hour.
            </div>
            {trainers.length ? (
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Trainer</TableHead>
                    <TableHead>Basis</TableHead>
                    {months.map((m) => (
                      <TableHead key={m} className="text-right">
                        {formatDate(monthStart(m), { month: "short" })}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainers.map((t) => (
                    <TableRow key={t.userId}>
                      <TableCell>
                        <Link
                          href={t.href}
                          className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                        >
                          {t.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {t.payBasis === "Hourly"
                          ? `Hourly · PKR ${(t.rate ?? 0).toLocaleString("en-US")}`
                          : "Salary"}
                      </TableCell>
                      {months.map((m, i) => {
                        const h = hoursFor(t.userId, i)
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
            ) : (
              <div className="p-4">
                <EmptyState title="No trainers on HR yet" />
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function StaffAttendancePage() {
  return (
    <>
      <PageHeader
        title="Staff attendance"
        description="Check-in and check-out for staff and full-time trainers; class hours taught for every trainer."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Attendance />
      </Suspense>
    </>
  )
}
