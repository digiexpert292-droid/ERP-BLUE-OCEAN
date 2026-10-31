import type { Metadata } from "next"
import Link from "next/link"
import { Building2, GraduationCap, Hourglass, Plus, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  InstitutesTable,
  type InstituteRow,
} from "@/components/platform/institutes-table"
import { statsFor } from "@/lib/mock/platform"
import { subdomainFor, tenants } from "@/lib/mock/tenants"
import { plans } from "@/lib/modules"
import {
  instituteTypeLabel,
  tenantStatusLabel,
  tenantStatusTone,
  usagePercent,
} from "@/lib/platform-rules"
import { formatMoney, formatNumber } from "@/lib/format"

export const metadata: Metadata = { title: "Institutes" }

export default function InstitutesPage() {
  const rows: InstituteRow[] = tenants.map((t) => {
    const s = statsFor(t.slug)
    const students = s?.activeStudents ?? 0
    return {
      slug: t.slug,
      name: t.branding.displayName,
      subdomain: subdomainFor(t.slug),
      type: instituteTypeLabel[t.type],
      plan: plans.find((p) => p.id === t.planId)?.name ?? t.planId,
      status: tenantStatusLabel[t.status],
      statusTone: tenantStatusTone[t.status],
      students,
      studentLimit: t.limits.students,
      usage: usagePercent(students, t.limits.students),
      campuses: t.campuses.length,
      mrr: s?.mrr ?? 0,
      createdOn: s?.createdOn ?? "",
      lastActive: s?.lastActive ?? "—",
    }
  })
  const mrr = rows.reduce((sum, r) => sum + r.mrr, 0)

  return (
    <>
      <PageHeader
        title="Institutes"
        description="Every institute on the product: plan, usage and what it pays."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/platform/institutes/new" />}
          >
            <Plus /> New institute
          </Button>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Institutes"
          value={String(rows.length)}
          icon={Building2}
          hint={`${tenants.reduce((n, t) => n + t.campuses.length, 0)} campuses`}
        />
        <StatCard
          label="Students"
          value={formatNumber(rows.reduce((n, r) => n + r.students, 0))}
          icon={GraduationCap}
          tone="ocean"
        />
        <StatCard
          label="On trial"
          value={String(tenants.filter((t) => t.status === "trial").length)}
          icon={Hourglass}
          tone="warning"
        />
        <StatCard
          label="Monthly recurring revenue"
          value={formatMoney(mrr)}
          icon={Wallet}
          tone="success"
        />
      </div>
      <InstitutesTable rows={rows} />
    </>
  )
}
