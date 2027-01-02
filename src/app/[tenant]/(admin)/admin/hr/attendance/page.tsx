import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plane,
  UserCheck,
  UserX,
} from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { AttendanceRegister } from "@/components/hr/attendance-register"
import { TEACHING_LOAD, monthEnd, monthStart } from "@/lib/hr-rules"
import { addDays, campusClock, campusToday, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import { canDo, isAdmin } from "@/server/guards/guards"
import {
  attendanceMonth,
  attendanceToday,
  officeHours,
} from "@/server/modules/hr/attendance"

export const metadata: Metadata = { title: "Staff attendance" }

const previousMonth = (month: string) =>
  addDays(monthStart(month), -1).slice(0, 7)

/** Steps through the months of the register. */
function MonthNav({ month, current }: { month: string; current: string }) {
  const step = (m: string, label: string, icon: React.ReactNode) => (
    <Button
      variant="outline"
      size="icon-sm"
      nativeButton={false}
      render={
        <Link href={`/admin/hr/attendance?month=${m}`} aria-label={label} />
      }
    >
      {icon}
    </Button>
  )
  const next = addDays(monthEnd(month), 1).slice(0, 7)
  return (
    <div className="mb-3 flex items-center gap-2">
      {step(previousMonth(month), "Previous month", <ChevronLeft />)}
      <span className="min-w-36 text-center font-medium">
        {formatDate(monthStart(month), { month: "long", year: "numeric" })}
      </span>
      {month < current && step(next, "Next month", <ChevronRight />)}
    </div>
  )
}

async function Attendance({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[] }>
}) {
  const asked = (await searchParams).month
  const ctx = await getContext()
  const today = campusToday()
  const now = campusClock(new Date()).time
  const thisMonth = today.slice(0, 7)
  const picked =
    typeof asked === "string" &&
    /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) &&
    asked <= thisMonth
      ? asked
      : null
  const month = picked ?? thisMonth
  const lastDay = monthEnd(month) < today ? monthEnd(month) : today
  const ownLocked = !isAdmin(ctx)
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
  for (let d = monthStart(month); d <= lastDay; d = addDays(d, 1)) days.push(d)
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

      <Tabs key={month} defaultValue={picked ? "month" : "today"}>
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
            ownLocked={ownLocked}
          />
        </TabsContent>

        <TabsContent value="month">
          <MonthNav month={month} current={thisMonth} />
          <AttendanceRegister
            rows={register}
            days={days}
            canEdit={canEdit}
            ownLocked={ownLocked}
          />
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

export default function StaffAttendancePage({
  searchParams,
}: PageProps<"/[tenant]/admin/hr/attendance">) {
  return (
    <>
      <PageHeader
        title="Staff attendance"
        description="Check-in and check-out for staff and full-time trainers; class hours taught for every trainer."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Attendance searchParams={searchParams} />
      </Suspense>
    </>
  )
}
