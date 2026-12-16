import type { Metadata } from "next"
import { Suspense } from "react"
import { PageTabs } from "@/components/shared/page-tabs"
import { BillsTab } from "./bills-tab"
import { CalendarRange, Receipt, TrendingDown } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExpensesManager } from "@/components/finance/expenses-manager"
import { financialYearFor } from "@/lib/accounting-rules"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listExpenses } from "@/server/modules/accounting/expenses"

export const metadata: Metadata = { title: "Expenses & bills" }

const monthBefore = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`
}

async function Expenses() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, canEdit] = await Promise.all([
    listExpenses(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  const live = rows.filter((r) => !r.voided)
  const sum = (list: typeof live) => list.reduce((n, r) => n + r.amountPkr, 0)
  const month = today.slice(0, 7)
  const thisMonth = sum(live.filter((e) => e.date.startsWith(month)))
  const lastMonth = sum(
    live.filter((e) => e.date.startsWith(monthBefore(month))),
  )
  const fy = financialYearFor(today)
  const year = live.filter((e) => e.date >= fy.startsOn && e.date <= fy.endsOn)
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="This month"
          value={formatMoney(thisMonth)}
          icon={TrendingDown}
          tone="danger"
          hint={
            lastMonth
              ? `${thisMonth >= lastMonth ? "+" : ""}${Math.round(((thisMonth - lastMonth) / lastMonth) * 100)}% vs last month`
              : "nothing spent last month"
          }
        />
        <StatCard
          label="Last month"
          value={formatMoney(lastMonth)}
          icon={CalendarRange}
        />
        <StatCard
          label="This financial year"
          value={formatMoney(sum(year))}
          icon={Receipt}
          tone="ocean"
          hint={`${year.length} entries · ${fy.name}`}
        />
      </div>
      <ExpensesManager rows={rows} today={today} canEdit={canEdit} />
    </>
  )
}

export default function ExpensesPage({
  searchParams,
}: PageProps<"/[tenant]/admin/finance/expenses">) {
  return (
    <>
      <PageHeader
        title="Expenses & bills"
        description="Running costs paid now, and vendor bills to pay later. Each one posts to the books."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <PageTabs
          searchParams={searchParams}
          tabs={[
            { value: "expenses", label: "Expenses", content: <Expenses /> },
            {
              value: "bills",
              label: "Bills & vendors",
              content: <BillsTab />,
            },
          ]}
        />
      </Suspense>
    </>
  )
}
