import type { Metadata } from "next"
import { Suspense } from "react"
import { cookies } from "next/headers"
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
import { users } from "@/lib/mock/users"
import { roles, type RoleKey } from "@/lib/rbac"
import { SESSION_COOKIE, decodeSession } from "@/lib/session"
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

const greeting = "Good morning"

async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>
}) {
  const session = decodeSession((await cookies()).get(SESSION_COOKIE)?.value)
  // Platform staff never reach this page (proxy sends them to /platform).
  const role = (session?.role ?? "super_admin") as RoleKey
  const user = users.find((u) => u.id === session?.userId)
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
  const first = (user?.name ?? "Ayesha Khan")
    .replace(/^Dr\.\s+/, "")
    .split(" ")[0]

  return (
    <>
      <PageHeader
        title={`${greeting}, ${first}`}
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
      {view === "owner" && <OwnerDashboard />}
      {view === "coordinator" && <CoordinatorDashboard />}
      {view === "accounts" && <AccountsDashboard />}
      {view === "front_desk" && <FrontDeskDashboard />}
      {view === "hr" && <HrDashboard />}
    </>
  )
}

export default function AdminDashboard({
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
      <Dashboard searchParams={searchParams} />
    </Suspense>
  )
}
