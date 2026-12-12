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
import type { DashboardMoney } from "@/server/modules/fees/stats"
import type { IncomeExpenseMonth } from "@/server/modules/accounting/statements"
import type { LearningApproval } from "@/server/modules/lms/stats"
import type { Ticket } from "@/lib/comms-rules"

import type { ExamRow } from "@/server/modules/exams/exams"
import type { HrHome } from "@/server/modules/hr/home"
import type { RunSummary } from "@/server/modules/hr/payroll"
import {
  dashboardAlerts,
  type DashboardInsights,
} from "@/server/modules/insights/dashboard"
import type { LowAttendanceRow } from "@/server/modules/schedule/attendance-stats"
import type { SessionView } from "@/server/modules/schedule/sessions"
import type { StudentNumbers } from "@/server/modules/students/dashboard"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

const LOW_ATTENDANCE = 75
const pct = (n: number | null) => (n === null ? "—" : `${n}%`)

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

export function OwnerDashboard({
  numbers,
  classes,
  money,
  months,
  learning,
  insights,
}: {
  numbers: StudentNumbers
  classes: SessionView[]
  insights: DashboardInsights
  /** Quizzes and unit marks waiting on approval (from the database). */
  learning: LearningApproval[]
  /** Fee figures; null for viewers without fee access. */
  money: DashboardMoney | null
  /** Income vs expense by month; null without expense access. */
  months: IncomeExpenseMonth[] | null
}) {
  const att = insights.attendance
  const alerts = dashboardAlerts(
    insights,
    money ? { students: money.overdueStudents, amount: money.overdue } : null,
  )
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={String(numbers.active)}
          icon={GraduationCap}
          hint={`${numbers.waiting} waiting to start`}
        />
        <StatCard
          label="Classes today"
          value={String(classes.filter((c) => c.status !== "Cancelled").length)}
          icon={Presentation}
          tone="ocean"
          hint={`${classes.filter((c) => c.status === "Live").length} live now`}
        />
        <StatCard
          label="Attendance"
          value={pct(att.overall)}
          icon={CalendarCheck}
          tone="success"
          hint={
            att.overall === null
              ? "no classes marked yet"
              : `${att.low} below ${LOW_ATTENDANCE}%`
          }
        />
        <StatCard
          label="Income this month"
          value={money ? formatMoney(money.collected) : "—"}
          icon={Wallet}
          change={money?.change ?? undefined}
          hint={money ? "vs last month" : "no fee access"}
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
            {months ? (
              <IncomeExpenseChart data={months} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Needs expense access.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Students by programme</CardTitle>
            <CardDescription>Current learners</CardDescription>
          </CardHeader>
          <CardContent>
            {insights.programmeMix.length ? (
              <>
                <ProgrammeMixChart data={insights.programmeMix} />
                <ul className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  {insights.programmeMix.map((p, i) => (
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
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No enrolled students yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <TodayClassesCard sessions={classes} className="lg:col-span-2" />
        <AlertsCard alerts={alerts} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ApprovalsCard items={[...learning, ...insights.financeApprovals]} />
        <Card>
          <CardHeader>
            <CardTitle>Attendance by programme</CardTitle>
            <CardDescription>Warning below {LOW_ATTENDANCE}%</CardDescription>
          </CardHeader>
          <CardContent>
            {att.byProgramme.length ? (
              <AttendanceByProgrammeChart data={att.byProgramme} />
            ) : (
              <p className="text-sm text-muted-foreground">
                No classes marked yet.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Money owed</CardTitle>
            <CardDescription>Fees not paid yet</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-muted/60 p-3">
              <span className="flex items-center gap-2 text-muted-foreground">
                <WalletCards className="size-4" /> Outstanding dues
              </span>
              <span className="font-semibold tabular-nums">
                {money ? formatMoney(money.outstanding) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-destructive/10 p-3">
              <span className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-4" /> Overdue
              </span>
              <span className="font-semibold text-destructive tabular-nums">
                {money ? formatMoney(money.overdue) : "—"}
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
          {numbers.recent.length ? (
            <RecentStudentsTable data={numbers.recent} />
          ) : (
            <p className="text-sm text-muted-foreground">No students yet.</p>
          )}
        </CardContent>
      </Card>
    </>
  )
}

export function CoordinatorDashboard({
  classes,
  learning,
  exams,
  insights,
  low,
}: {
  classes: SessionView[]
  insights: DashboardInsights
  /** Students under the attendance limit, lowest first. */
  low: LowAttendanceRow[]
  /** Result sheets, quizzes and unit marks waiting on approval (from the database). */
  learning: LearningApproval[]
  /** Exams in the next three weeks (from the database). */
  exams: ExamRow[]
}) {
  const upcoming = exams
  const pending = learning
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Classes today"
          value={String(classes.filter((c) => c.status !== "Cancelled").length)}
          icon={Presentation}
          tone="ocean"
          hint={`${classes.filter((c) => c.status === "Live").length} live now`}
        />
        <StatCard
          label="Attendance"
          value={pct(insights.attendance.overall)}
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
        <TodayClassesCard sessions={classes} className="lg:col-span-2" />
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
                    {e.batch} · {e.start} · {e.room}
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
                  sub={s.batch}
                  href={`/admin/students/${s.id}`}
                />
                <span className="font-medium text-destructive tabular-nums">
                  {s.rate}%
                </span>
              </li>
            ))}
            {!low.length && (
              <li className="text-sm text-muted-foreground">
                Everyone is above {LOW_ATTENDANCE}%.
              </li>
            )}
          </ul>
        </ListCard>
      </div>
    </>
  )
}

export function AccountsDashboard({
  money,
  months,
  payroll: run,
  financeApprovals,
}: {
  financeApprovals: DashboardInsights["financeApprovals"]
  money: DashboardMoney | null
  months: IncomeExpenseMonth[] | null
  /** The latest payroll run, when the viewer may see payroll. */
  payroll: RunSummary | null
}) {
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/admin/finance/day-close" />}
        >
          <Banknote /> Today&apos;s collection
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={money ? formatMoney(money.collected) : "—"}
          icon={Banknote}
          tone="success"
          change={money?.change ?? undefined}
          hint="vs last month"
        />
        <StatCard
          label="Outstanding"
          value={money ? formatMoney(money.outstanding) : "—"}
          icon={WalletCards}
          tone="ocean"
        />
        <StatCard
          label="Overdue"
          value={money ? formatMoney(money.overdue) : "—"}
          icon={AlertTriangle}
          tone="danger"
          hint={`${money?.overdueStudents ?? 0} students`}
        />
        <StatCard
          label={
            run
              ? `Payroll ${formatDate(`${run.month}-01`, { month: "short" })}`
              : "Payroll"
          }
          value={run ? formatMoney(run.net) : "—"}
          icon={Wallet}
          hint={run ? run.status.toLowerCase() : "no runs yet"}
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Income vs expenses</CardTitle>
            <CardDescription>PKR, payroll included</CardDescription>
          </CardHeader>
          <CardContent>
            {months ? (
              <IncomeExpenseChart data={months} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Needs expense access.
              </p>
            )}
          </CardContent>
        </Card>
        <ApprovalsCard items={financeApprovals} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard title="Overdue instalments" href="/admin/finance/dues">
          <ul className="grid gap-2">
            {(money?.overdueList ?? []).map((d) => (
              <li
                key={d.key}
                className="flex items-center justify-between gap-2"
              >
                <PersonCell
                  name={d.student}
                  sub={`${d.label} · ${d.daysOverdue} days late`}
                  href={`/admin/finance/invoices/${d.invoiceId}`}
                />
                <span className="font-medium text-destructive tabular-nums">
                  {formatMoney(d.outstanding, d.currency)}
                </span>
              </li>
            ))}
            {!money?.overdueList.length && (
              <li className="text-sm text-muted-foreground">
                Nothing overdue.
              </li>
            )}
          </ul>
        </ListCard>
        <ListCard title="Latest payments" href="/admin/finance/payments">
          <PaymentsTable
            data={money?.recentPayments ?? []}
            toolbar={false}
            pageSize={5}
          />
        </ListCard>
      </div>
    </>
  )
}

/** Front desk home. */
export function FrontDeskDashboard({
  numbers,
  classes,
  tickets: open,
}: {
  numbers: StudentNumbers
  classes: SessionView[]
  /** Open support tickets (not resolved). */
  tickets: Ticket[]
}) {
  const docs = numbers.docsToCheck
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
          value={String(numbers.waiting)}
          icon={Hourglass}
          tone="ocean"
        />
        <StatCard
          label="Enrolments awaiting payment"
          value={String(numbers.pendingPayment)}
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
        <TodayClassesCard sessions={classes} className="lg:col-span-2" />
        <ListCard title="Open tickets" href="/admin/tickets">
          {!open.length && (
            <p className="text-sm text-muted-foreground">No open tickets.</p>
          )}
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
        {!docs.length && (
          <p className="text-sm text-muted-foreground">Nothing to check.</p>
        )}
        <ul className="grid gap-2 sm:grid-cols-2">
          {docs.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-2 rounded-lg border p-3"
            >
              <PersonCell
                name={s.name}
                sub={s.studentNo}
                href={`/admin/students/${s.id}`}
              />
              <span className="text-right text-xs text-muted-foreground">
                {s.docs}
              </span>
            </li>
          ))}
        </ul>
      </ListCard>
    </>
  )
}

export function HrDashboard({
  home,
  desk,
}: {
  home: HrHome | null
  desk: { label: string; count: number; href: string }[]
}) {
  if (!home)
    return (
      <p className="text-sm text-muted-foreground">
        Needs access to Staff &amp; HR.
      </p>
    )
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="In today"
          value={`${home.presentToday} / ${home.headcount}`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="On leave"
          value={String(home.onLeaveToday)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Leave to decide"
          value={String(home.pendingLeave)}
          icon={ClipboardCheck}
          tone="warning"
        />
        <StatCard
          label="Contracts to renew"
          value={String(home.contractsEnding.length)}
          icon={Users}
          tone="danger"
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ApprovalsCard items={desk} />
        <ListCard title="Away today" href="/admin/hr/leave">
          <ul className="grid gap-2">
            {home.awayToday.map((l, i) => (
              <li key={i}>
                <PersonCell
                  name={l.name}
                  sub={`${l.type} until ${short(l.to)}`}
                />
              </li>
            ))}
            {!home.awayToday.length && (
              <li className="text-sm text-muted-foreground">Everyone is in.</li>
            )}
          </ul>
        </ListCard>
        <ListCard title="Contracts to renew" href="/admin/hr/contracts">
          <ul className="grid gap-2">
            {home.contractsEnding.map((c) => (
              <li
                key={c.userId}
                className="flex items-center justify-between gap-2"
              >
                <PersonCell
                  name={c.name}
                  sub={`Ends ${c.end ? short(c.end) : "—"}`}
                />
                <StatusBadge
                  status={c.state}
                  tone={c.state === "Expired" ? "danger" : "warning"}
                />
              </li>
            ))}
            {!home.contractsEnding.length && (
              <li className="text-sm text-muted-foreground">
                Nothing to renew.
              </li>
            )}
          </ul>
        </ListCard>
      </div>
    </>
  )
}
