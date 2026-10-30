import type { Metadata } from "next"
import { Banknote, Clock, Undo2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { RefundsManager } from "@/components/finance/approvals"
import { invoiceContext, invoices, refunds, sumPkr } from "@/lib/mock/finance"
import { studentById } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = { title: "Refunds" }

export default function RefundsPage() {
  return (
    <>
      <PageHeader
        title="Refunds"
        description="Requested by Accounts or the front desk, approved by Admin, then paid and marked paid."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Waiting for approval"
          value={String(refunds.filter((r) => r.status === "Pending").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Approved, not paid"
          value={formatMoney(
            sumPkr(refunds.filter((r) => r.status === "Approved")),
          )}
          icon={Undo2}
          tone="ocean"
        />
        <StatCard
          label="Refunded this year"
          value={formatMoney(
            sumPkr(refunds.filter((r) => r.status === "Paid")),
          )}
          icon={Banknote}
        />
      </div>
      <RefundsManager
        initial={refunds.map((r) => ({
          ...r,
          student: studentById(r.studentId)!.name,
        }))}
        invoices={invoices.map(invoiceContext)}
      />
    </>
  )
}
