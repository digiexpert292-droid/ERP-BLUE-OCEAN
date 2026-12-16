import type { Metadata } from "next"
import { Suspense } from "react"
import Image from "next/image"
import { notFound } from "next/navigation"
import {
  Building2,
  CalendarDays,
  Globe,
  GraduationCap,
  History,
  KeyRound,
  Sparkles,
  Users,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { InstituteActions } from "@/components/platform/institute-actions"
import { ModuleSwitches } from "@/components/platform/module-switches"
import {
  instituteTypeLabel,
  monthlyBill,
  tenantStatusLabel,
  tenantStatusTone,
  usagePercent,
  usageTone,
  type HealthTone,
} from "@/lib/platform-rules"
import { formatMoney, formatNumber } from "@/lib/format"
import { campusClock, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getInstituteDetail, listPlans } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Institute" }

/** A stored moment (UTC ISO) as campus date and time, e.g. "7 Dec 2026 17:05". */
const when = (isoTime: string) => {
  const { date, time } = campusClock(new Date(isoTime))
  return `${formatDate(date)} ${time}`
}

const barTone: Record<HealthTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
}

function UsageRow({
  label,
  used,
  limit,
  unit = "",
}: {
  label: string
  used: number
  limit: number
  unit?: string
}) {
  const percent = usagePercent(used, limit)
  return (
    <li className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {limit > 0
            ? `${formatNumber(used)}${unit} of ${formatNumber(limit)}${unit} · ${percent}%`
            : "Not in plan"}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", barTone[usageTone(percent)])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </li>
  )
}

async function InstitutePageContent({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [d, plans] = await Promise.all([getInstituteDetail(slug), listPlans()])
  if (!d) notFound()
  const plan = plans.find((p) => p.id === d.planId)

  return (
    <>
      <ProfileHeader
        backHref="/platform/institutes"
        backLabel="Institutes"
        icon={Building2}
        title={d.name}
        subtitle={`${instituteTypeLabel[d.type]} · ${d.planName} plan`}
        badges={
          <StatusBadge
            status={tenantStatusLabel[d.status]}
            tone={tenantStatusTone[d.status]}
          />
        }
        meta={[
          { icon: Globe, label: d.settings.portalUrl },
          {
            icon: Building2,
            label: `${d.campuses} campus${d.campuses === 1 ? "" : "es"}`,
          },
          { icon: CalendarDays, label: `Joined ${formatDate(d.createdOn)}` },
        ]}
        actions={
          <InstituteActions
            slug={d.slug}
            name={d.name}
            status={d.status}
            planId={d.planId}
            activeStudents={d.students}
            plans={plans
              .filter((p) => p.active)
              .map((p) => ({
                id: p.id,
                name: p.name,
                pricePerStudent: p.pricePerStudent,
                minimum: p.minimum,
              }))}
          />
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Students studying"
          value={formatNumber(d.students)}
          icon={GraduationCap}
          hint={`of ${formatNumber(d.limits.students)} seats`}
        />
        <StatCard
          label="Staff logins"
          value={formatNumber(d.staff)}
          icon={Users}
          tone="ocean"
          hint={`${formatNumber(d.logins)} active logins in all`}
        />
        <StatCard
          label="Plan price"
          value={formatMoney(monthlyBill(d.planId, d.students))}
          icon={KeyRound}
          tone="success"
          hint="per month for these students"
        />
        <StatCard
          label="AI credits this month"
          value={formatNumber(d.aiUsed)}
          icon={Sparkles}
          tone="warning"
          hint={`of ${formatNumber(d.limits.aiCredits)}`}
        />
      </div>

      <Tabs defaultValue="overview">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {["overview", "modules", "usage", "branding", "history"].map(
              (tab) => (
                <TabsTrigger key={tab} value={tab} className="px-3 capitalize">
                  {tab}
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent>
                <SectionTitle title="Institute" />
                <InfoList
                  items={[
                    { label: "Legal name", value: d.branding.legalName },
                    { label: "Type", value: instituteTypeLabel[d.type] },
                    { label: "Plan", value: d.planName },
                    { label: "Status", value: tenantStatusLabel[d.status] },
                    { label: "Joined", value: formatDate(d.createdOn) },
                    {
                      label: "Last sign-in",
                      value: d.lastActive ? when(d.lastActive) : "—",
                    },
                  ]}
                />
                <SectionTitle title="Contact" />
                <InfoList
                  items={[
                    { label: "Email", value: d.settings.supportEmail || "—" },
                    { label: "Phone", value: d.settings.phone || "—" },
                    { label: "Website", value: d.settings.website || "—" },
                    { label: "Address", value: d.settings.address || "—" },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <SectionTitle title="Campuses" />
                <ul className="grid gap-2">
                  {d.campusList.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center gap-3 rounded-lg border p-3 text-sm"
                    >
                      <span className="grid size-9 place-items-center rounded-lg bg-muted text-xs font-semibold">
                        {c.code}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium">{c.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {c.city}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="modules">
          <ModuleSwitches
            slug={d.slug}
            instituteName={d.name}
            planModules={plan?.modules ?? []}
            initial={d.enabledModules}
          />
        </TabsContent>

        <TabsContent value="usage">
          <Card>
            <CardContent>
              <SectionTitle
                title="Usage against limits"
                description="Amber from 75%, red from 90%."
              />
              <ul className="grid gap-5">
                <UsageRow
                  label="Students studying"
                  used={d.students}
                  limit={d.limits.students}
                />
                <UsageRow
                  label="Staff logins"
                  used={d.staff}
                  limit={d.limits.staff}
                />
                <UsageRow
                  label="AI credits this month"
                  used={d.aiUsed}
                  limit={d.limits.aiCredits}
                />
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding">
          <Card>
            <CardContent>
              <SectionTitle title="Branding" />
              <div className="mb-5 flex items-center gap-4 rounded-xl bg-navy-900 p-4 text-white">
                <Image
                  src={d.branding.logo}
                  unoptimized
                  alt={d.branding.legalName}
                  width={48}
                  height={48}
                  className="size-12 rounded-md bg-white object-contain p-1"
                />
                <div className="leading-tight">
                  <p className="font-display font-bold tracking-wide">
                    {d.branding.wordmark}
                  </p>
                  <p className="text-xs tracking-[0.2em] text-wave-400 uppercase">
                    {d.branding.tagline}
                  </p>
                </div>
              </div>
              <InfoList
                items={[
                  { label: "Display name", value: d.branding.displayName },
                  { label: "Wordmark", value: d.branding.wordmark },
                  { label: "Subline", value: d.branding.subline },
                  {
                    label: "Accent",
                    value: (
                      <span className="capitalize">{d.branding.accent}</span>
                    ),
                  },
                  { label: "Portal URL", value: d.settings.portalUrl },
                  {
                    label: "Sub-domain",
                    value: (
                      <span className="font-mono text-xs">
                        {d.slug}.campus.studyblueocean.com
                      </span>
                    ),
                  },
                  {
                    label: "Student ID prefix",
                    value: d.settings.studentIdPrefix,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent>
              <SectionTitle
                title="Platform changes"
                description="What the platform team changed for this institute. The institute sees these in its own audit log too."
              />
              {d.history.length ? (
                <ul className="divide-y">
                  {d.history.map((h) => (
                    <li
                      key={h.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm"
                    >
                      <History className="size-4 text-muted-foreground" />
                      <span className="min-w-0 flex-1">{h.summary}</span>
                      <span className="text-xs text-muted-foreground">
                        {when(h.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No platform changes yet.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function InstitutePage({
  params,
}: PageProps<"/platform/institutes/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <InstitutePageContent params={params} />
    </Suspense>
  )
}
