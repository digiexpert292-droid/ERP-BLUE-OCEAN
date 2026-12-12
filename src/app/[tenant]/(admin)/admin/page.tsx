import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Plus, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/shared/page-header"
import {
  AccountsDashboard,
  CoordinatorDashboard,
  FrontDeskDashboard,
  HrDashboard,
  OwnerDashboard,
} from "@/components/dashboard/role-dashboards"
import { DailySummary } from "@/components/ai/daily-summary"
import { SetupChecklist } from "@/components/setup/setup-checklist"
import { getContext } from "@/server/context/context"
import { listTickets } from "@/server/modules/comms/tickets"
import { canReadFees } from "@/server/modules/fees/access"
import { dashboardMoney } from "@/server/modules/fees/stats"
import { monthlyIncomeExpense } from "@/server/modules/accounting/statements"
import { deskLearning } from "@/server/modules/lms/stats"
import { deskExams } from "@/server/modules/exams/results"
import { deskHr, hrHome } from "@/server/modules/hr/home"
import { payrollRuns } from "@/server/modules/hr/payroll"
import { upcomingExams } from "@/server/modules/exams/transcripts"
import { setupDone } from "@/server/modules/setup/setup"
import { studentNumbers } from "@/server/modules/students/dashboard"
import { canDo } from "@/server/guards/guards"
import { dashboardInsights } from "@/server/modules/insights/dashboard"
import { lowAttendance } from "@/server/modules/schedule/attendance-stats"
import { listSessions } from "@/server/modules/schedule/sessions"
import { campusGreeting, campusToday } from "@/lib/time"
import { getTenant } from "@/lib/tenant-server"
import { roles, type RoleKey } from "@/lib/rbac"
import { getViewer } from "@/lib/viewer-server"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Dashboard" }

const views = [
  { key: "owner", label: "Owner", roles: ["super_admin", "admin"] },
  { key: "coordinator", label: "Coordinator", roles: ["coordinator"] },
  { key: "accounts", label: "Accounts", roles: ["accounts"] },
  { key: "front_desk", label: "Front desk", roles: ["front_desk"] },
  { key: "hr", label: "HR", roles: ["hr"] },
] as const

type ViewKey = (typeof views)[number]["key"]

async function Dashboard({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ as?: string }>
}) {
  const tenant = await getTenant(params)
  const viewer = await getViewer()
  // The portal shell only lets institute admins in; builds have no viewer.
  const role: RoleKey = viewer?.role ?? "super_admin"
  const own =
    views.find((v) => (v.roles as readonly string[]).includes(role))?.key ??
    "owner"
  // Owners can look at every role's dashboard; others see their own.
  const canSwitch = own === "owner"
  const asParam = (await searchParams).as
  const view: ViewKey =
    canSwitch && views.some((v) => v.key === asParam)
      ? (asParam as ViewKey)
      : own
  const ctx = await getContext()
  const today = campusToday()
  const wantsMoney = view === "owner" || view === "accounts"
  const wantsLearning = view === "owner" || view === "coordinator"
  const [
    numbers,
    done,
    classes,
    money,
    months,
    desk,
    exams,
    hr,
    payroll,
    tickets,
    insights,
    low,
  ] = await Promise.all([
    studentNumbers(ctx),
    view === "owner" ? setupDone(ctx) : [],
    (await canDo(ctx, "timetable", "view"))
      ? listSessions(ctx, { from: today, to: today })
      : [],
    wantsMoney && (await canReadFees(ctx)) ? dashboardMoney(ctx) : null,
    wantsMoney && (await canDo(ctx, "expenses", "view"))
      ? monthlyIncomeExpense(ctx)
      : null,
    wantsLearning
      ? Promise.all([deskExams(ctx), deskLearning(ctx)]).then((x) => x.flat())
      : [],
    view === "coordinator" ? upcomingExams(ctx, { days: 21 }) : [],
    view === "hr" && (await canDo(ctx, "staff", "view"))
      ? Promise.all([hrHome(ctx), deskHr(ctx)])
      : null,
    view === "accounts" &&
    (await canDo(ctx, "expenses", "view")) &&
    ctx.modules.has("payroll")
      ? payrollRuns(ctx).then((r) => r[0] ?? null)
      : null,
    view === "front_desk"
      ? listTickets(ctx).then((t) => t.filter((x) => x.status !== "Resolved"))
      : [],
    dashboardInsights(ctx),
    view === "coordinator" && (await canDo(ctx, "attendance", "view"))
      ? lowAttendance(ctx)
      : [],
  ])
  const learning = desk
  const first = (viewer?.name ?? "").replace(/^Dr\.\s+/, "").split(" ")[0]

  return (
    <>
      <PageHeader
        title={`${campusGreeting()}, ${first}`}
        description={`${roles.find((r) => r.key === role)?.label ?? "Admin"} · here is what needs you today.`}
        actions={
          view === "owner" && (
            <>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/admin/enrolments/new" />}
              >
                <UserPlus /> New enrolment
              </Button>
              <Button
                nativeButton={false}
                render={<Link href="/admin/students/new" />}
              >
                <Plus /> Add student
              </Button>
            </>
          )
        }
      />
      {canSwitch && (
        <nav
          aria-label="Dashboard view"
          className="mb-4 flex flex-wrap gap-1.5"
        >
          {views.map((v) => (
            <Link
              key={v.key}
              href={v.key === "owner" ? "/admin" : `/admin?as=${v.key}`}
              aria-current={view === v.key ? "page" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium hover:bg-accent",
                view === v.key &&
                  "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
              )}
            >
              {v.label}
            </Link>
          ))}
        </nav>
      )}
      {view === "owner" && (
        <SetupChecklist name={tenant.branding.displayName} done={done} />
      )}
      {view === "owner" && <DailySummary />}
      {view === "owner" && (
        <OwnerDashboard
          numbers={numbers}
          classes={classes}
          money={money}
          months={months}
          learning={learning}
          insights={insights}
        />
      )}
      {view === "coordinator" && (
        <CoordinatorDashboard
          classes={classes}
          learning={learning}
          exams={exams}
          insights={insights}
          low={low}
        />
      )}
      {view === "accounts" && (
        <AccountsDashboard
          money={money}
          months={months}
          payroll={payroll}
          financeApprovals={insights.financeApprovals}
        />
      )}
      {view === "front_desk" && (
        <FrontDeskDashboard
          numbers={numbers}
          classes={classes}
          tickets={tickets}
        />
      )}
      {view === "hr" && (
        <HrDashboard home={hr?.[0] ?? null} desk={hr?.[1] ?? []} />
      )}
    </>
  )
}

export default function AdminDashboard({
  params,
  searchParams,
}: PageProps<"/[tenant]/admin">) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-4">
          <Skeleton className="h-16 w-72" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      }
    >
      <Dashboard params={params} searchParams={searchParams} />
    </Suspense>
  )
}
