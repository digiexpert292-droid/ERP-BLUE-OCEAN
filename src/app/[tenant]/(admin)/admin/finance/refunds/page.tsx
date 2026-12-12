import type { Metadata } from "next"
import { Suspense } from "react"
import { Banknote, Clock, Undo2 } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { RefundsManager } from "@/components/finance/approvals"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  adjustableInvoices,
  listRefunds,
  type RefundRow,
} from "@/server/modules/fees/adjustments"

export const metadata: Metadata = { title: "Refunds" }

const sum = (rows: RefundRow[]) =>
  rows.reduce((n, r) => n + toPkr(r.amount, r.currency), 0)

async function Refunds() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, invoices, canDecide] = await Promise.all([
    listRefunds(ctx),
    adjustableInvoices(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Waiting for approval"
          value={String(rows.filter((r) => r.status === "Pending").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Approved, not paid"
          value={formatMoney(sum(rows.filter((r) => r.status === "Approved")))}
          icon={Undo2}
          tone="ocean"
        />
        <StatCard
          label="Refunded this year"
          value={formatMoney(
            sum(
              rows.filter(
                (r) =>
                  r.status === "Paid" &&
                  r.paidOn?.startsWith(today.slice(0, 4)),
              ),
            ),
          )}
          icon={Banknote}
        />
      </div>
      <RefundsManager
        rows={rows}
        invoices={invoices}
        canDecide={canDecide}
        today={today}
      />
    </>
  )
}

export default function RefundsPage() {
  return (
    <>
      <PageHeader
        title="Refunds"
        description="Asked for by Accounts or the front desk, approved by someone else, then paid and marked paid."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Refunds />
      </Suspense>
    </>
  )
}
