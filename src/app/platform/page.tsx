import type { Metadata } from "next"
import Link from "next/link"
import {
  Building2,
  GraduationCap,
  Hourglass,
  Plus,
  ReceiptText,
  Wallet,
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
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AlertsCard } from "@/components/dashboard/widgets"
import {
  MrrTrendChart,
  PlanMixChart,
} from "@/components/platform/platform-charts"
import type { Alert } from "@/lib/mock/insights"
import {
  platformInvoices,
  revenueByMonth,
  statsFor,
  tenantStats,
} from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { plans } from "@/lib/modules"
import { trialDaysLeft, usagePercent } from "@/lib/platform-rules"
import { formatMoney, formatNumber } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Platform dashboard" }

const TRIAL_WARNING_DAYS = 14

const nameOf = (slug: string) =>
  tenants.find((t) => t.slug === slug)?.branding.displayName ?? slug

function needsAttention(): Alert[] {
  const trials: Alert[] = tenantStats
    .filter(
      (s) =>
        s.trialEnds && trialDaysLeft(s.trialEnds, TODAY) <= TRIAL_WARNING_DAYS,
    )
    .map((s) => ({
      id: `trial-${s.slug}`,
      tone: "warning",
      title: `${nameOf(s.slug)} trial ends soon`,
      detail: `${trialDaysLeft(s.trialEnds!, TODAY)} days left · ${s.activeStudents} students added`,
      href: `/platform/institutes/${s.slug}`,
    }))
  const overdue: Alert[] = platformInvoices
    .filter((i) => i.status === "Overdue")
    .map((i) => ({
      id: `overdue-${i.id}`,
      tone: "danger",
      title: `${nameOf(i.slug)} invoice overdue`,
      detail: `${i.id} · ${formatMoney(i.amount)}`,
      href: "/platform/billing",
    }))
  const full: Alert[] = tenants
    .map((t) => ({
      t,
      percent: usagePercent(
        statsFor(t.slug)?.activeStudents ?? 0,
        t.limits.students,
      ),
    }))
    .filter(({ percent }) => percent >= 90)
    .map(({ t, percent }) => ({
      id: `limit-${t.slug}`,
      tone: "info",
      title: `${t.branding.displayName} near its student limit`,
      detail: `${percent}% of ${formatNumber(t.limits.students)} seats used`,
      href: `/platform/institutes/${t.slug}`,
    }))
  return [...overdue, ...trials, ...full]
}

export default function PlatformDashboard() {
  const mrr = tenantStats.reduce((sum, s) => sum + s.mrr, 0)
  const [previous, current] = revenueByMonth.slice(-2)
  const change = Math.round(((current.mrr - previous.mrr) / previous.mrr) * 100)
  const paying = tenants.filter(
    (t) => t.status === "active" || t.status === "past_due",
  ).length
  const trials = tenantStats.filter(
    (s) =>
      s.trialEnds && trialDaysLeft(s.trialEnds, TODAY) <= TRIAL_WARNING_DAYS,
  ).length
  const students = tenantStats.reduce((sum, s) => sum + s.activeStudents, 0)
  const pastDue = platformInvoices.filter((i) => i.status === "Overdue")
  const planMix = plans
    .map((p) => ({
      key: p.id,
      label: p.name,
      value: tenants.filter((t) => t.planId === p.id).length,
    }))
    .filter((p) => p.value > 0)
  const signUps = [...tenantStats]
    .sort((a, b) => b.createdOn.localeCompare(a.createdOn))
    .slice(0, 5)

  return (
    <>
      <PageHeader
        title="Platform dashboard"
        description="Every institute on the product, what it pays and what needs you."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/platform/institutes/new" />}
          >
            <Plus /> New institute
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Monthly recurring revenue"
          value={formatMoney(mrr)}
          icon={Wallet}
          change={change}
          hint="vs last month"
        />
        <StatCard
          label="Active institutes"
          value={String(paying)}
          icon={Building2}
          tone="ocean"
          hint={`${tenants.length} in total`}
        />
        <StatCard
          label="Students across institutes"
          value={formatNumber(students)}
          icon={GraduationCap}
          tone="success"
        />
        <StatCard
          label="Trials ending"
          value={String(trials)}
          icon={Hourglass}
          tone="warning"
          hint={`within ${TRIAL_WARNING_DAYS} days`}
        />
        <StatCard
          label="Past due"
          value={formatMoney(pastDue.reduce((sum, i) => sum + i.amount, 0))}
          icon={ReceiptText}
          tone="danger"
          hint={`${pastDue.length} overdue invoice${pastDue.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recurring revenue</CardTitle>
            <CardDescription>PKR billed per month</CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/platform/billing" />}
              >
                Billing
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <MrrTrendChart data={revenueByMonth} />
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

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AlertsCard alerts={needsAttention()} />
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Latest sign-ups</CardTitle>
            <CardDescription>Newest institutes first</CardDescription>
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
              {signUps.map((s) => {
                const t = tenants.find((x) => x.slug === s.slug)!
                return (
                  <li
                    key={s.slug}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm"
                  >
                    <Link
                      href={`/platform/institutes/${s.slug}`}
                      className="min-w-0 flex-1 font-medium hover:underline"
                    >
                      {t.branding.displayName}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {plans.find((p) => p.id === t.planId)?.name} ·{" "}
                        {formatNumber(s.activeStudents)} students
                      </span>
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(s.createdOn)}
                    </span>
                    <StatusBadge
                      status={t.status === "trial" ? "Trial" : "Active"}
                      tone={t.status === "trial" ? "warning" : "success"}
                    />
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
