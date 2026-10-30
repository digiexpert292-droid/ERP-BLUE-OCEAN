import type { Metadata } from "next"
import { BadgePercent, Clock, GraduationCap } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { DiscountsManager } from "@/components/finance/approvals"
import { discounts, invoiceContext, invoices, sumPkr } from "@/lib/mock/finance"
import { studentById } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = { title: "Discounts & scholarships" }

export default function DiscountsPage() {
  const approved = discounts.filter((d) => d.status === "Approved")
  return (
    <>
      <PageHeader
        title="Discounts & scholarships"
        description="Sibling, merit, need-based and staff discounts. Each one needs Admin approval before the invoice changes."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Waiting for approval"
          value={String(discounts.filter((d) => d.status === "Pending").length)}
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
          label="Given this year"
          value={formatMoney(sumPkr(approved))}
          icon={BadgePercent}
          hint="PKR equivalent"
        />
      </div>
      <DiscountsManager
        initial={discounts.map((d) => ({
          ...d,
          student: studentById(d.studentId)!.name,
        }))}
        invoices={invoices
          .filter((i) => i.status !== "Cancelled")
          .map(invoiceContext)}
      />
    </>
  )
}
