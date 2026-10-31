import type { Metadata } from "next"
import { Suspense } from "react"
import Image from "next/image"
import { notFound } from "next/navigation"
import {
  Building2,
  CalendarDays,
  Globe,
  GraduationCap,
  HardDrive,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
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
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { InstituteActions } from "@/components/platform/institute-actions"
import { ModuleSwitches } from "@/components/platform/module-switches"
import {
  platformAudit,
  platformInvoices,
  platformTenantBySlug,
  statsFor,
} from "@/lib/mock/platform"
import { subdomainFor, tenants } from "@/lib/mock/tenants"
import { plans } from "@/lib/modules"
import {
  instituteTypeLabel,
  monthlyBill,
  tenantStatusLabel,
  tenantStatusTone,
  trialDaysLeft,
  usagePercent,
  usageTone,
  type HealthTone,
} from "@/lib/platform-rules"
import { formatMoney, formatNumber } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return tenants.map((t) => ({ slug: t.slug }))
}

export async function generateMetadata({
  params,
}: PageProps<"/platform/institutes/[slug]">): Promise<Metadata> {
  const { slug } = await params
  return {
    title: platformTenantBySlug(slug)?.branding.displayName ?? "Institute",
  }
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
  const t = platformTenantBySlug(slug)
  if (!t) notFound()

  const s = statsFor(t.slug)!
  const plan = plans.find((p) => p.id === t.planId)!
  const subdomain = subdomainFor(t.slug)
  const invoices = platformInvoices
    .filter((i) => i.slug === t.slug)
    .toReversed()
  const audit = platformAudit.filter((a) => a.target === t.slug)
  const base = monthlyBill(t.planId, s.activeStudents)
  const perStudent = s.activeStudents * plan.pricePerStudent

  return (
    <>
      <ProfileHeader
        backHref="/platform/institutes"
        backLabel="Institutes"
        icon={Building2}
        title={t.branding.displayName}
        subtitle={`${instituteTypeLabel[t.type]} · ${plan.name} plan`}
        badges={
          <>
            <StatusBadge
              status={tenantStatusLabel[t.status]}
              tone={tenantStatusTone[t.status]}
            />
            {s.trialEnds && (
              <StatusBadge
                status={`${trialDaysLeft(s.trialEnds, TODAY)} days left`}
                tone="warning"
              />
            )}
          </>
        }
        meta={[
          { icon: Globe, label: `${subdomain}.campus.studyblueocean.com` },
          {
            icon: Building2,
            label: `${t.campuses.length} campus${t.campuses.length === 1 ? "" : "es"}`,
          },
          { icon: CalendarDays, label: `Joined ${formatDate(s.createdOn)}` },
        ]}
        actions={
          <InstituteActions
            name={t.branding.displayName}
            subdomain={subdomain}
            status={t.status}
            planId={t.planId}
            activeStudents={s.activeStudents}
          />
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={formatNumber(s.activeStudents)}
          icon={GraduationCap}
          hint={`of ${formatNumber(t.limits.students)} seats`}
        />
        <StatCard
          label="Staff accounts"
          value={formatNumber(s.staff)}
          icon={Users}
          tone="ocean"
        />
        <StatCard
          label="Monthly bill"
          value={s.mrr ? formatMoney(s.mrr) : "Trial"}
          icon={Wallet}
          tone="success"
        />
        <StatCard
          label="Storage"
          value={`${s.storageGb} GB`}
          icon={HardDrive}
          tone="warning"
          hint={`of ${t.limits.storageGb} GB`}
        />
      </div>

      <Tabs defaultValue="overview">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {[
              "overview",
              "modules",
              "subscription",
              "usage",
              "branding",
              "audit",
            ].map((tab) => (
              <TabsTrigger key={tab} value={tab} className="px-3 capitalize">
                {tab}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent>
                <SectionTitle title="Institute" />
                <InfoList
                  items={[
                    { label: "Legal name", value: t.branding.legalName },
                    { label: "Type", value: instituteTypeLabel[t.type] },
                    { label: "Plan", value: plan.name },
                    {
                      label: "Status",
                      value: tenantStatusLabel[t.status],
                    },
                    { label: "Joined", value: formatDate(s.createdOn) },
                    { label: "Last active", value: s.lastActive },
                    { label: "Currency", value: t.settings.currency },
                    { label: "Time zone", value: t.settings.timeZone },
                  ]}
                />
                <SectionTitle title="Contact" />
                <InfoList
                  items={[
                    { label: "Email", value: t.settings.supportEmail },
                    { label: "Phone", value: t.settings.phone },
                    { label: "Website", value: t.settings.website },
                    { label: "Address", value: t.settings.address },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <SectionTitle title="Campuses" />
                <ul className="grid gap-2">
                  {t.campuses.map((c) => (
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
                          {c.currency && ` · ${c.currency}`}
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
            instituteName={t.branding.displayName}
            planId={t.planId}
            initial={t.modules}
          />
        </TabsContent>

        <TabsContent value="subscription">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardContent>
                <SectionTitle title="Monthly bill" />
                <InfoList
                  columns={1}
                  items={[
                    { label: "Plan", value: plan.name },
                    {
                      label: "Per student",
                      value: `${formatMoney(plan.pricePerStudent)} × ${formatNumber(s.activeStudents)} = ${formatMoney(perStudent)}`,
                    },
                    {
                      label: "Plan minimum",
                      value: formatMoney(plan.minimum),
                    },
                    { label: "Add-ons", value: formatMoney(s.addOns) },
                    {
                      label: "Total",
                      value: (
                        <span className="font-semibold">
                          {t.status === "trial"
                            ? `Free trial (then ${formatMoney(base + s.addOns)})`
                            : formatMoney(s.mrr)}
                        </span>
                      ),
                    },
                  ]}
                />
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardContent>
                <SectionTitle title="Invoices" />
                {invoices.length ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Invoice</TableHead>
                          <TableHead>Month</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Paid on</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.map((i) => (
                          <TableRow key={i.id}>
                            <TableCell className="font-mono text-xs">
                              {i.id}
                            </TableCell>
                            <TableCell>
                              {formatDate(`${i.month}-01`, {
                                month: "short",
                                year: "numeric",
                              })}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(i.amount)}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={i.status} />
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {i.paidOn ? formatDate(i.paidOn) : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No invoices yet — the first one is raised when the trial
                    ends.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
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
                  label="Students"
                  used={s.activeStudents}
                  limit={t.limits.students}
                />
                <UsageRow
                  label="Staff accounts"
                  used={s.staff}
                  limit={t.limits.staff}
                />
                <UsageRow
                  label="Storage"
                  used={s.storageGb}
                  limit={t.limits.storageGb}
                  unit=" GB"
                />
                <UsageRow
                  label="AI credits this month"
                  used={s.aiCredits}
                  limit={t.limits.aiCredits}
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
                  src={t.branding.logo}
                  alt={t.branding.legalName}
                  width={48}
                  height={48}
                  className="size-12 rounded-md bg-white object-contain p-1"
                />
                <div className="leading-tight">
                  <p className="font-display font-bold tracking-wide">
                    {t.branding.wordmark}
                  </p>
                  <p className="text-xs tracking-[0.2em] text-wave-400 uppercase">
                    {t.branding.tagline}
                  </p>
                </div>
              </div>
              <InfoList
                items={[
                  { label: "Display name", value: t.branding.displayName },
                  { label: "Wordmark", value: t.branding.wordmark },
                  { label: "Subline", value: t.branding.subline },
                  {
                    label: "Accent",
                    value: (
                      <span className="capitalize">{t.branding.accent}</span>
                    ),
                  },
                  { label: "Portal URL", value: t.settings.portalUrl },
                  {
                    label: "Sub-domain",
                    value: (
                      <span className="font-mono text-xs">
                        {subdomain}.campus.studyblueocean.com
                      </span>
                    ),
                  },
                  {
                    label: "Student ID prefix",
                    value: t.settings.studentIdPrefix,
                  },
                  { label: "Language", value: t.settings.locale.toUpperCase() },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent>
              <SectionTitle
                title="Audit log"
                description="What platform staff changed for this institute."
              />
              {audit.length ? (
                <ul className="divide-y">
                  {audit.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm"
                    >
                      <Sparkles className="size-4 text-muted-foreground" />
                      <span className="min-w-0 flex-1">{a.action}</span>
                      <span className="text-xs text-muted-foreground">
                        {a.who} · {a.time}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No platform changes recorded yet.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// The institute is read from the URL, so it streams in behind a skeleton.
export default function InstitutePage({
  params,
}: PageProps<"/platform/institutes/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <InstitutePageContent params={params} />
    </Suspense>
  )
}
