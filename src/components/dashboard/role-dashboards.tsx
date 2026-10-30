import Link from "next/link"
import {
  AlertTriangle,
  Banknote,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  FileWarning,
  GraduationCap,
  Hourglass,
  LifeBuoy,
  Plane,
  Presentation,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  WalletCards,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PersonCell } from "@/components/shared/person-cell"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  AttendanceByProgrammeChart,
  ProgrammeMixChart,
} from "@/components/dashboard/admin-charts"
import { RecentStudentsTable } from "@/components/dashboard/recent-students-table"
import {
  AlertsCard,
  ApprovalsCard,
  TodayClassesCard,
} from "@/components/dashboard/widgets"
import { IncomeExpenseChart } from "@/components/finance/finance-charts"
import { PaymentsTable } from "@/components/finance/finance-tables"
import { batchById, roomById } from "@/lib/mock/academics"
import { tickets } from "@/lib/mock/communication"
import { exams } from "@/lib/mock/exams"
import { dues, paymentRows, toPkr } from "@/lib/mock/finance"
import {
  attendees,
  contractState,
  contracts,
  employeeById,
  leaveRequests,
  payrollRuns,
  runTotals,
  staffAttendance,
} from "@/lib/mock/hr"
import {
  LOW_ATTENDANCE,
  alerts,
  approvals,
  attendanceByProgramme,
  kpis,
  programmeMix,
  recentStudentRows,
} from "@/lib/mock/insights"
import { enrolments, studentById, students } from "@/lib/mock/people"
import { monthlyTotalsWithPayroll } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { TODAY, addDays, formatDate } from "@/lib/time"

const short = (date: string) =>
  formatDate(date, { day: "numeric", month: "short" })

function ListCard({
  title,
  description,
  href,
  children,
  className,
}: {
  title: string
  description?: string
  href?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {href && (
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href={href} />}
            >
              View all
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function OwnerDashboard() {
  const k = kpis()
  const a = approvals()
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={String(k.activeStudents)}
          icon={GraduationCap}
          hint={`${k.waitingToStart} waiting to start`}
        />
        <StatCard
          label="Classes today"
          value={String(k.classesToday)}
          icon={Presentation}
          tone="ocean"
          hint={`${k.liveNow} live now`}
        />
        <StatCard
          label="Attendance"
          value={`${k.attendance}%`}
          icon={CalendarCheck}
          tone="success"
          hint={`${k.lowAttendance} below ${LOW_ATTENDANCE}%`}
        />
        <StatCard
          label="Income this month"
          value={formatMoney(k.incomeThisMonth)}
          icon={Wallet}
          change={k.incomeChange}
          hint="vs last month"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Income vs expenses</CardTitle>
            <CardDescription>
              PKR, this academic year · payroll included
            </CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/admin/reports/finance" />}
              >
                Report
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <IncomeExpenseChart data={monthlyTotalsWithPayroll()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Students by programme</CardTitle>
            <CardDescription>Current learners</CardDescription>
          </CardHeader>
          <CardContent>
            <ProgrammeMixChart data={programmeMix()} />
            <ul className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {programmeMix().map((p, i) => (
                <li key={p.key} className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: `var(--chart-${i + 1})` }}
                  />
                  <span className="text-muted-foreground">{p.label}</span>
                  <span className="ml-auto font-medium tabular-nums">
                    {p.value}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <TodayClassesCard className="lg:col-span-2" />
        <AlertsCard alerts={alerts()} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ApprovalsCard items={[...a.academic, ...a.finance, ...a.hr]} />
        <Card>
          <CardHeader>
            <CardTitle>Attendance by programme</CardTitle>
            <CardDescription>Warning below {LOW_ATTENDANCE}%</CardDescription>
          </CardHeader>
          <CardContent>
            <AttendanceByProgrammeChart data={attendanceByProgramme()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Money owed</CardTitle>
            <CardDescription>PKR equivalent</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-muted/60 p-3">
              <span className="flex items-center gap-2 text-muted-foreground">
                <WalletCards className="size-4" /> Outstanding dues
              </span>
              <span className="font-semibold tabular-nums">
                {formatMoney(k.outstanding)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-destructive/10 p-3">
              <span className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-4" /> Overdue
              </span>
              <span className="font-semibold text-destructive tabular-nums">
                {formatMoney(k.overdue)}
              </span>
            </div>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/admin/finance/dues" />}
            >
              Open dues
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Recent students</CardTitle>
          <CardDescription>
            Latest enrolments across all programmes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecentStudentsTable data={recentStudentRows()} />
        </CardContent>
      </Card>
    </>
  )
}

export function CoordinatorDashboard() {
  const k = kpis()
  const upcoming = exams.filter(
    (e) => e.status === "Scheduled" && e.date <= addDays(TODAY, 21),
  )
  const low = students
    .filter(
      (s) =>
        s.attendance > 0 &&
        s.attendance < LOW_ATTENDANCE &&
        s.status !== "Withdrawn",
    )
    .sort((a, b) => a.attendance - b.attendance)
  const pending = approvals().academic
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Classes today"
          value={String(k.classesToday)}
          icon={Presentation}
          tone="ocean"
          hint={`${k.liveNow} live now`}
        />
        <StatCard
          label="Attendance"
          value={`${k.attendance}%`}
          icon={CalendarCheck}
          tone="success"
        />
        <StatCard
          label={`Below ${LOW_ATTENDANCE}%`}
          value={String(low.length)}
          icon={AlertTriangle}
          tone="danger"
          hint="students"
        />
        <StatCard
          label="Waiting for you"
          value={String(pending.reduce((n, p) => n + p.count, 0))}
          icon={ClipboardCheck}
          tone="warning"
          hint="approvals"
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <TodayClassesCard className="lg:col-span-2" />
        <ApprovalsCard items={pending} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard
          title="Upcoming exams"
          description="Next three weeks"
          href="/admin/exams"
        >
          <ul className="divide-y">
            {upcoming.map((e) => (
              <li
                key={e.id}
                className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="w-14 shrink-0 text-sm font-semibold text-navy-700 tabular-nums dark:text-wave-400">
                  {short(e.date)}
                </span>
                <Link href={`/admin/exams/${e.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium hover:text-ocean-500">
                    {e.unit}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {batchById(e.batchId).code} · {e.start} ·{" "}
                    {roomById(e.roomId)?.name}
                  </span>
                </Link>
              </li>
            ))}
            {!upcoming.length && (
              <li className="text-sm text-muted-foreground">No exams soon.</li>
            )}
          </ul>
        </ListCard>
        <ListCard
          title="Low attendance"
          description={`Students under ${LOW_ATTENDANCE}%`}
          href="/admin/attendance"
        >
          <ul className="grid gap-2">
            {low.slice(0, 6).map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2"
              >
                <PersonCell
                  name={s.name}
                  sub={batchById(s.batchId).code}
                  href={`/admin/students/${s.id}`}
                />
                <span className="font-medium text-destructive tabular-nums">
                  {s.attendance}%
                </span>
              </li>
            ))}
          </ul>
        </ListCard>
      </div>
      <div className="mt-4">
        <AlertsCard
          alerts={alerts().filter(
            (a) => a.id !== "overdue" && a.id !== "contracts",
          )}
        />
      </div>
    </>
  )
}

export function AccountsDashboard() {
  const k = kpis()
  const overdue = dues.filter((d) => d.status === "Overdue")
  const run = payrollRuns.at(-1)!
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(k.incomeThisMonth)}
          icon={Banknote}
          tone="success"
          change={k.incomeChange}
          hint="vs last month"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(k.outstanding)}
          icon={WalletCards}
          tone="ocean"
        />
        <StatCard
          label="Overdue"
          value={formatMoney(k.overdue)}
          icon={AlertTriangle}
          tone="danger"
          hint={`${k.overdueStudents} students`}
        />
        <StatCard
          label={`Payroll ${formatDate(`${run.month}-01`, { month: "short" })}`}
          value={formatMoney(runTotals(run).net)}
          icon={Wallet}
          hint={run.status.toLowerCase()}
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Income vs expenses</CardTitle>
            <CardDescription>PKR, payroll included</CardDescription>
          </CardHeader>
          <CardContent>
            <IncomeExpenseChart data={monthlyTotalsWithPayroll()} />
          </CardContent>
        </Card>
        <ApprovalsCard items={approvals().finance} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard title="Overdue instalments" href="/admin/finance/dues">
          <ul className="grid gap-2">
            {overdue.slice(0, 6).map((d) => (
              <li
                key={d.key}
                className="flex items-center justify-between gap-2"
              >
                <PersonCell
                  name={studentById(d.studentId)!.name}
                  sub={`${d.label} · ${d.daysOverdue} days late`}
                  href={`/admin/finance/invoices/${d.invoiceId}`}
                />
                <span className="font-medium text-destructive tabular-nums">
                  {formatMoney(toPkr(d.outstanding, d.currency))}
                </span>
              </li>
            ))}
          </ul>
        </ListCard>
        <ListCard title="Latest payments" href="/admin/finance/payments">
          <PaymentsTable
            data={paymentRows().slice(0, 5)}
            toolbar={false}
            pageSize={5}
          />
        </ListCard>
      </div>
    </>
  )
}

export function FrontDeskDashboard() {
  const waiting = students.filter((s) => s.status === "Enrolled")
  const pendingPayment = enrolments.filter(
    (e) => e.status === "Pending payment",
  )
  const docs = students.filter(
    (s) =>
      s.documents.some((d) => d.status !== "Verified") &&
      s.status !== "Withdrawn",
  )
  const open = tickets.filter((t) => t.status !== "Resolved")
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          nativeButton={false}
          render={<Link href="/admin/students/new" />}
        >
          <UserPlus /> Add student
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/admin/enrolments/new" />}
        >
          <GraduationCap /> New enrolment
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/admin/tickets" />}
        >
          <LifeBuoy /> Support tickets
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waiting to start"
          value={String(waiting.length)}
          icon={Hourglass}
          tone="ocean"
        />
        <StatCard
          label="Enrolments awaiting payment"
          value={String(pendingPayment.length)}
          icon={CreditCard}
          tone="warning"
        />
        <StatCard
          label="Documents to check"
          value={String(docs.length)}
          icon={FileWarning}
          tone="danger"
          hint="students"
        />
        <StatCard
          label="Open tickets"
          value={String(open.length)}
          icon={LifeBuoy}
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <TodayClassesCard className="lg:col-span-2" />
        <ListCard title="Open tickets" href="/admin/tickets">
          <ul className="grid gap-2">
            {open.slice(0, 5).map((t) => (
              <li key={t.id}>
                <Link
                  href={`/admin/tickets/${t.id}`}
                  className="block rounded-lg border p-3 hover:bg-accent/50"
                >
                  <span className="block truncate text-sm font-medium">
                    {t.subject}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t.raisedBy} · {t.priority}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </ListCard>
      </div>
      <ListCard
        className="mt-4"
        title="Documents to check"
        description="Missing or not yet verified"
        href="/admin/students"
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {docs.slice(0, 8).map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-2 rounded-lg border p-3"
            >
              <PersonCell
                name={s.name}
                sub={s.id}
                href={`/admin/students/${s.id}`}
              />
              <span className="text-right text-xs text-muted-foreground">
                {s.documents
                  .filter((d) => d.status !== "Verified")
                  .map((d) => `${d.name} (${d.status.toLowerCase()})`)
                  .join(", ")}
              </span>
            </li>
          ))}
        </ul>
      </ListCard>
    </>
  )
}

export function HrDashboard() {
  const today = staffAttendance.filter((a) => a.date === TODAY)
  const away = leaveRequests.filter(
    (l) => l.status === "Approved" && l.from <= TODAY && l.to >= TODAY,
  )
  const ending = contracts.filter((c) => contractState(c) !== "Active")
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="In today"
          value={`${today.filter((a) => a.checkIn).length} / ${attendees.length}`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="On leave"
          value={String(away.length)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Leave to decide"
          value={String(
            leaveRequests.filter((l) => l.status === "Pending").length,
          )}
          icon={ClipboardCheck}
          tone="warning"
        />
        <StatCard
          label="Contracts to renew"
          value={String(ending.length)}
          icon={Users}
          tone="danger"
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ApprovalsCard items={approvals().hr} />
        <ListCard title="Away today" href="/admin/hr/leave">
          <ul className="grid gap-2">
            {away.map((l) => (
              <li key={l.id}>
                <PersonCell
                  name={employeeById(l.employeeId)!.name}
                  sub={`${l.type} until ${short(l.to)}${l.cover ? ` · cover ${l.cover}` : ""}`}
                />
              </li>
            ))}
          </ul>
        </ListCard>
        <ListCard title="Contracts to renew" href="/admin/hr/contracts">
          <ul className="grid gap-2">
            {ending.map((c) => (
              <li
                key={c.employeeId}
                className="flex items-center justify-between gap-2"
              >
                <PersonCell
                  name={employeeById(c.employeeId)!.name}
                  sub={`Ends ${c.end ? short(c.end) : "—"}`}
                />
                <StatusBadge
                  status={contractState(c)}
                  tone={contractState(c) === "Expired" ? "danger" : "warning"}
                />
              </li>
            ))}
          </ul>
        </ListCard>
      </div>
    </>
  )
}
