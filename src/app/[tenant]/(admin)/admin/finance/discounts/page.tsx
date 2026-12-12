import type { Metadata } from "next"
import { Suspense } from "react"
import { BadgePercent, Clock, GraduationCap } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { DiscountsManager } from "@/components/finance/approvals"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  adjustableInvoices,
  listDiscounts,
} from "@/server/modules/fees/adjustments"

export const metadata: Metadata = { title: "Discounts & scholarships" }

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

export default function DiscountsPage() {
  return (
    <>
      <PageHeader
        title="Discounts & scholarships"
        description="Sibling, merit, need-based and staff discounts. Someone other than the requester approves each one before the invoice changes."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Discounts />
      </Suspense>
    </>
  )
}
