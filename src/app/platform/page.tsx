import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Building2, GraduationCap, KeyRound, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { PlanMixChart } from "@/components/platform/platform-charts"
import {
  tenantStatusLabel,
  tenantStatusTone,
  usagePercent,
} from "@/lib/platform-rules"
import { formatNumber } from "@/lib/format"
import { campusClock, formatDate } from "@/lib/time"
import { listInstitutes, listPlans } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Platform dashboard" }

async function Dashboard() {
  const [institutes, plans] = await Promise.all([listInstitutes(), listPlans()])
  const sum = (key: "students" | "staff" | "logins") =>
    institutes.reduce((n, i) => n + i[key], 0)
  const active = institutes.filter((i) => i.status === "active").length
  const planMix = plans
    .filter((p) => p.institutes > 0)
    .map((p) => ({ key: p.id, label: p.name, value: p.institutes }))
  const nearLimit = institutes.filter(
    (i) => usagePercent(i.students, i.limits.students) >= 90,
  )

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Institutes"
          value={String(institutes.length)}
          icon={Building2}
          hint={`${active} active`}
        />
        <StatCard
          label="Students studying"
          value={formatNumber(sum("students"))}
          icon={GraduationCap}
          tone="ocean"
        />
        <StatCard
          label="Staff and trainers"
          value={formatNumber(sum("staff"))}
          icon={Users}
          tone="success"
          hint="active logins"
        />
        <StatCard
          label="All active logins"
          value={formatNumber(sum("logins"))}
          icon={KeyRound}
          tone="navy"
          hint="including students and parents"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Institutes</CardTitle>
            <CardDescription>Plan, students and last sign-in</CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/platform/institutes" />}
              >
                View all
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {institutes.map((i) => (
                <li
                  key={i.slug}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm"
                >
                  <Link
                    href={`/platform/institutes/${i.slug}`}
                    className="min-w-0 flex-1 font-medium hover:underline"
                  >
                    {i.name}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {i.planName} · {formatNumber(i.students)} students
                    </span>
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {i.lastActive
                      ? `Last sign-in ${formatDate(campusClock(new Date(i.lastActive)).date)}`
                      : "No sign-in yet"}
                  </span>
                  <StatusBadge
                    status={tenantStatusLabel[i.status]}
                    tone={tenantStatusTone[i.status]}
                  />
                </li>
              ))}
            </ul>
            {nearLimit.length > 0 && (
              <p className="mt-3 rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
                Near the student limit:{" "}
                {nearLimit.map((i) => i.name).join(", ")}.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Plan mix</CardTitle>
            <CardDescription>Institutes by plan</CardDescription>
          </CardHeader>
          <CardContent>
            <PlanMixChart data={planMix} />
            <ul className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {planMix.map((p, i) => (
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
    </>
  )
}

export default function PlatformDashboard() {
  return (
    <>
      <PageHeader
        title="Platform dashboard"
        description="Every institute on the product, its plan and how much it is used."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  )
}
