import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import {
  Banknote,
  CalendarClock,
  FileWarning,
  Plane,
  UserCheck,
  Users,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { SectionTitle } from "@/components/shared/info-list"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { AppraisalsCard } from "@/components/hr/appraisals-card"
import { contractTone } from "@/components/hr/hr-tones"
import { monthName } from "@/components/hr/payslip"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { hrHome } from "@/server/modules/hr/home"
import { appraisals, onboarding } from "@/server/modules/hr/reviews"

export const metadata: Metadata = { title: "HR overview" }

async function Overview() {
  const ctx = await getContext()
  const [h, joiners, reviews, canEdit] = await Promise.all([
    hrHome(ctx),
    onboarding(ctx),
    appraisals(ctx),
    canDo(ctx, "staff", "full"),
  ])
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Headcount"
          value={String(h.headcount)}
          icon={Users}
          hint={`${h.staff} staff · ${h.trainers} trainers`}
        />
        <StatCard
          label="In today"
          value={String(h.presentToday)}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="On leave today"
          value={String(h.onLeaveToday)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Leave to decide"
          value={String(h.pendingLeave)}
          icon={CalendarClock}
          tone="warning"
        />
        <StatCard
          label="Contracts ending or expired"
          value={String(h.contractsEnding.length)}
          icon={FileWarning}
          tone={h.contractsEnding.length ? "warning" : "navy"}
          hint="within 90 days"
        />
        <StatCard
          label={
            h.latestRun ? `Payroll ${monthName(h.latestRun.month)}` : "Payroll"
          }
          value={h.latestRun ? formatMoney(h.latestRun.net) : "—"}
          icon={Banknote}
          hint={h.latestRun ? h.latestRun.status : "no runs yet"}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent>
            <SectionTitle
              title="Contracts to renew"
              description="Ending within 90 days or already expired."
            />
            {h.contractsEnding.length ? (
              <ul className="grid gap-3 text-sm">
                {h.contractsEnding.map((c) => (
                  <li
                    key={c.userId}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>
                      <Link
                        href="/admin/hr/contracts"
                        className="font-medium hover:underline"
                      >
                        {c.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {c.kind} · ends {c.end ? formatDate(c.end) : "—"}
                      </span>
                    </span>
                    <StatusBadge
                      status={c.state}
                      tone={contractTone[c.state]}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No contracts to renew" />
            )}
          </CardContent>
        </Card>
        <div className="grid content-start gap-4">
          <Card>
            <CardContent>
              <SectionTitle
                title="Onboarding"
                description="Steps still open for each person."
              />
              {joiners.length ? (
                <ul className="grid gap-3 text-sm">
                  {joiners.map((p) => (
                    <li key={p.userId}>
                      <Link
                        href={p.href}
                        className="font-medium hover:underline"
                      >
                        {p.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {p.designation}
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {p.missing.map((step) => (
                          <StatusBadge
                            key={step}
                            status={step}
                            tone="warning"
                          />
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {h.headcount
                    ? "Everyone has a login, contract, signed copy, salary account and documents."
                    : "Staff and trainers with a login appear here."}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <SectionTitle title="Headcount by department" />
              {h.byDepartment.length ? (
                <ul className="grid gap-2 text-sm">
                  {h.byDepartment.map((d) => (
                    <li key={d.department} className="flex justify-between">
                      <span>{d.department}</span>
                      <span className="font-semibold tabular-nums">
                        {d.count}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Staff and trainers with a login appear here.
                </p>
              )}
            </CardContent>
          </Card>
          {h.awayToday.length > 0 && (
            <Card>
              <CardContent>
                <SectionTitle title="Away today" />
                <ul className="grid gap-2 text-sm">
                  {h.awayToday.map((l, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span>{l.name}</span>
                      <span className="text-muted-foreground">
                        {l.type} · until {formatDate(l.to)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <div className="mt-4">
        <AppraisalsCard view={reviews} canEdit={canEdit} />
      </div>
    </>
  )
}

export default function HrOverviewPage() {
  return (
    <>
      <PageHeader
        title="HR overview"
        description="Headcount, onboarding, contracts, appraisals, leave and payroll at a glance."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Overview />
      </Suspense>
    </>
  )
}
