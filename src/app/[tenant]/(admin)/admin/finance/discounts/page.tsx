import type { Metadata } from "next"
import { Suspense } from "react"
import { BadgePercent, Clock, GraduationCap } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DiscountsManager,
  WaiversManager,
} from "@/components/finance/approvals"
import { ScholarshipsManager } from "@/components/finance/scholarships-manager"
import { SiblingPolicy } from "@/components/finance/sibling-policy"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  adjustableInvoices,
  listDiscounts,
  listWaivers,
} from "@/server/modules/fees/adjustments"
import {
  getSiblingPolicy,
  listFamilies,
  listScholarships,
  scholarshipStudents,
} from "@/server/modules/fees/scholarships"

export const metadata: Metadata = { title: "Discounts & waivers" }

const tabs = [
  ["discounts", "Discounts"],
  ["scholarships", "Scholarships"],
  ["siblings", "Sibling discount"],
  ["waivers", "Waivers"],
] as const

type TabValue = (typeof tabs)[number][0]

async function Discounts() {
  const ctx = await getContext()
  const [rows, invoices, canDecide] = await Promise.all([
    listDiscounts(ctx),
    adjustableInvoices(ctx),
    canDo(ctx, "fees", "full"),
  ])
  const approved = rows.filter((d) => d.status === "Approved")
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Waiting for approval"
          value={String(rows.filter((d) => d.status === "Pending").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Students with a discount"
          value={String(new Set(approved.map((d) => d.studentId)).size)}
          icon={GraduationCap}
          tone="ocean"
        />
        <StatCard
          label="Given in all"
          value={formatMoney(
            approved.reduce((n, d) => n + toPkr(d.amount, d.currency), 0),
          )}
          icon={BadgePercent}
          hint="approved discounts"
        />
      </div>
      <DiscountsManager rows={rows} invoices={invoices} canDecide={canDecide} />
    </>
  )
}

async function Scholarships() {
  const ctx = await getContext()
  const [rows, students, canEdit] = await Promise.all([
    listScholarships(ctx),
    scholarshipStudents(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <ScholarshipsManager rows={rows} students={students} canEdit={canEdit} />
  )
}

async function Siblings() {
  const ctx = await getContext()
  const [policy, families, canEdit] = await Promise.all([
    getSiblingPolicy(ctx),
    listFamilies(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <SiblingPolicy initial={policy} families={families} canEdit={canEdit} />
  )
}

// Write-offs of what a student already owes (late fees first).
async function Waivers() {
  const ctx = await getContext()
  const [rows, invoices, canDecide] = await Promise.all([
    listWaivers(ctx),
    adjustableInvoices(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <WaiversManager rows={rows} invoices={invoices} canDecide={canDecide} />
  )
}

async function DiscountTabs({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { tab } = await searchParams
  const open: TabValue = tabs.find(([v]) => v === tab)?.[0] ?? "discounts"
  return (
    <Tabs defaultValue={open}>
      <TabsList className="mb-4">
        {tabs.map(([value, label]) => (
          <TabsTrigger key={value} value={value} className="px-3">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="discounts">
        <Suspense fallback={<DetailSkeleton />}>
          <Discounts />
        </Suspense>
      </TabsContent>
      <TabsContent value="scholarships">
        <Suspense fallback={<DetailSkeleton />}>
          <Scholarships />
        </Suspense>
      </TabsContent>
      <TabsContent value="siblings">
        <Suspense fallback={<DetailSkeleton />}>
          <Siblings />
        </Suspense>
      </TabsContent>
      <TabsContent value="waivers">
        <Suspense fallback={<DetailSkeleton />}>
          <Waivers />
        </Suspense>
      </TabsContent>
    </Tabs>
  )
}

export default function DiscountsPage({
  searchParams,
}: PageProps<"/[tenant]/admin/finance/discounts">) {
  return (
    <>
      <PageHeader
        title="Discounts & waivers"
        description="Discounts and scholarships lower a student's fees; waivers write off part of what they already owe. Someone other than the requester approves each one before the invoice changes."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <DiscountTabs searchParams={searchParams} />
      </Suspense>
    </>
  )
}
