import type { Metadata } from "next"
import { CalendarRange, FileWarning, Receipt, TrendingDown } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExpensesManager } from "@/components/finance/expenses-manager"
import { expenses, sumPkr } from "@/lib/mock/finance"
import { formatMoney } from "@/lib/format"
import { TODAY } from "@/lib/time"

export const metadata: Metadata = { title: "Expenses" }

export default function ExpensesPage() {
  const month = TODAY.slice(0, 7)
  const last = `${month.slice(0, 5)}${String(Number(month.slice(5)) - 1).padStart(2, "0")}`
  const thisMonth = sumPkr(expenses.filter((e) => e.date.startsWith(month)))
  const lastMonth = sumPkr(expenses.filter((e) => e.date.startsWith(last)))
  return (
    <>
      <PageHeader
        title="Expenses"
        description="Rent, utilities, awarding body fees, marketing and other running costs."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="This month"
          value={formatMoney(thisMonth)}
          icon={TrendingDown}
          tone="danger"
          hint={
            lastMonth
              ? `${thisMonth >= lastMonth ? "+" : ""}${Math.round(((thisMonth - lastMonth) / lastMonth) * 100)}% vs last month`
              : undefined
          }
        />
        <StatCard
          label="Last month"
          value={formatMoney(lastMonth)}
          icon={CalendarRange}
        />
        <StatCard
          label="This year"
          value={formatMoney(sumPkr(expenses))}
          icon={Receipt}
          tone="ocean"
          hint={`${expenses.length} entries`}
        />
        <StatCard
          label="Bills missing"
          value={String(expenses.filter((e) => !e.hasReceipt).length)}
          icon={FileWarning}
          tone="warning"
          hint="attach before audit"
        />
      </div>
      <ExpensesManager initial={expenses} />
    </>
  )
}
