import type { Metadata } from "next"
import { Suspense } from "react"
import { PiggyBank, Scale, TrendingDown, TrendingUp } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BooksBehind } from "@/components/finance/books-behind"
import { ReportExport } from "@/components/reports/report-export"
import { StatCard } from "@/components/shared/stat-card"
import {
  IncomeExpenseChart,
  MonthlyTable,
  SplitDonut,
} from "@/components/finance/finance-charts"
import { financialYearFor } from "@/lib/accounting-rules"
import { formatCompact, formatMoney } from "@/lib/format"
import { campusToday, formatDate } from "@/lib/time"
import { Lock } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { booksGap } from "@/server/modules/accounting/postings"
import {
  expensesByAccount,
  feeIncomeByProgramme,
  monthlyIncomeExpense,
  yearMonths,
} from "@/server/modules/accounting/statements"

export const metadata: Metadata = { title: "Finance report" }

async function Report() {
  const ctx = await getContext()
  const today = campusToday()
  if (!(await canDo(ctx, "expenses", "view")))
    return (
      <EmptyState
        icon={Lock}
        title="The finance report needs expense access"
        description="Ask an admin if you need to see income and spending."
      />
    )
  const fy = financialYearFor(today)
  const period = { from: fy.startsOn, to: today }
  const [months, byProgramme, byAccount, gap] = await Promise.all([
    monthlyIncomeExpense(ctx, yearMonths(today)),
    feeIncomeByProgramme(ctx, period),
    expensesByAccount(ctx, period),
    booksGap(ctx),
  ])
  const income = months.reduce((n, m) => n + m.income, 0)
  const spent = months.reduce((n, m) => n + m.expenses, 0)
  const net = income - spent
  const programmeData = byProgramme.map((p, i) => ({ key: `p${i}`, ...p }))
  const categoryData = byAccount.map((c, i) => ({ key: `c${i}`, ...c }))

  const first = formatDate(`${months[0]!.month}-01`, {
    month: "short",
    year: "numeric",
  })
  const lastLabel = formatDate(`${months.at(-1)!.month}-01`, {
    month: "short",
    year: "numeric",
  })

  return (
    <>
      <PageHeader
        title="Income vs expense"
        description={`${fy.name}: ${first} – ${lastLabel}, from the books. Income is fee receipts less refunds paid; expenses include posted payroll.`}
        actions={
          <ReportExport
            filename="finance-report"
            printTargetId="report"
            sheets={[
              {
                name: "By month",
                rows: months.map((m) => ({
                  Month: m.month,
                  Income: m.income,
                  Payroll: m.payroll,
                  "Other expenses": m.other,
                  "Total expenses": m.expenses,
                  Net: m.net,
                })),
              },
              {
                name: "Income by programme",
                rows: programmeData.map((p) => ({
                  Programme: p.label,
                  Income: p.value,
                })),
              },
              {
                name: "Expenses by account",
                rows: categoryData.map((c) => ({
                  Account: c.label,
                  Amount: c.value,
                })),
              },
            ]}
          />
        }
      />
      <div id="report" className="grid gap-0">
        <BooksBehind gap={gap} />
        <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Income"
            value={formatMoney(income)}
            icon={TrendingUp}
            tone="success"
          />
          <StatCard
            label="Expenses"
            value={formatMoney(spent)}
            icon={TrendingDown}
            tone="danger"
          />
          <StatCard
            label="Net"
            value={formatMoney(net)}
            icon={PiggyBank}
            tone={net >= 0 ? "ocean" : "danger"}
          />
          <StatCard
            label="Margin"
            value={income > 0 ? `${Math.round((net / income) * 100)}%` : "—"}
            icon={Scale}
            hint="net ÷ income"
          />
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>By month</CardTitle>
            <CardDescription>
              Income and expenses posted in each month of the financial year.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <IncomeExpenseChart data={months} />
          </CardContent>
        </Card>

        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Income by programme</CardTitle>
            </CardHeader>
            <CardContent>
              <SplitDonut
                data={programmeData}
                center={formatCompact(income)}
                sub="PKR"
              />
              <ul className="mt-4 grid gap-1.5 text-sm">
                {programmeData
                  .sort((a, b) => b.value - a.value)
                  .map((p) => (
                    <li key={p.key} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{p.label}</span>
                      <span className="tabular-nums">
                        {formatMoney(p.value)}
                      </span>
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Expenses by account</CardTitle>
            </CardHeader>
            <CardContent>
              <SplitDonut
                data={categoryData}
                center={formatCompact(spent)}
                sub="PKR"
              />
              <ul className="mt-4 grid gap-1.5 text-sm">
                {categoryData
                  .sort((a, b) => b.value - a.value)
                  .map((c) => (
                    <li key={c.key} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{c.label}</span>
                      <span className="tabular-nums">
                        {formatMoney(c.value)}
                      </span>
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <MonthlyTable
              data={months.map((m) => ({
                ...m,
                month: formatDate(`${m.month}-01`, {
                  month: "long",
                  year: "numeric",
                }),
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function FinanceReportPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Report />
    </Suspense>
  )
}
