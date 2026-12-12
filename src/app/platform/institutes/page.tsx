import type { Metadata } from "next"
import { Suspense } from "react"
import { Building2, GraduationCap, Hourglass, Users } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  InstitutesTable,
  type InstituteRow,
} from "@/components/platform/institutes-table"
import {
  instituteTypeLabel,
  monthlyBill,
  tenantStatusLabel,
  tenantStatusTone,
  usagePercent,
} from "@/lib/platform-rules"
import { formatNumber } from "@/lib/format"
import { campusClock, formatDate } from "@/lib/time"
import { listInstitutes } from "@/server/platform/platform"

export const metadata: Metadata = { title: "Institutes" }

async function Institutes() {
  const list = await listInstitutes()
  const rows: InstituteRow[] = list.map((i) => ({
    slug: i.slug,
    name: i.name,
    subdomain: i.slug,
    type: instituteTypeLabel[i.type],
    plan: i.planName,
    status: tenantStatusLabel[i.status],
    statusTone: tenantStatusTone[i.status],
    students: i.students,
    studentLimit: i.limits.students,
    usage: usagePercent(i.students, i.limits.students),
    campuses: i.campuses,
    staff: i.staff,
    bill: monthlyBill(i.planId, i.students),
    createdOn: i.createdOn,
    lastActive: i.lastActive
      ? formatDate(campusClock(new Date(i.lastActive)).date)
      : "—",
  }))
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Institutes"
          value={String(list.length)}
          icon={Building2}
          hint={`${list.reduce((n, i) => n + i.campuses, 0)} campuses`}
        />
        <StatCard
          label="Students studying"
          value={formatNumber(list.reduce((n, i) => n + i.students, 0))}
          icon={GraduationCap}
          tone="ocean"
        />
        <StatCard
          label="Staff logins"
          value={formatNumber(list.reduce((n, i) => n + i.staff, 0))}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="On trial"
          value={String(list.filter((i) => i.status === "trial").length)}
          icon={Hourglass}
          tone="warning"
        />
      </div>
      <InstitutesTable rows={rows} />
    </>
  )
}

export default function InstitutesPage() {
  return (
    <>
      <PageHeader
        title="Institutes"
        description="Every institute on the product: plan, students and activity. Plan price is worked out from the plan; billing is not set up yet."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Institutes />
      </Suspense>
    </>
  )
}
