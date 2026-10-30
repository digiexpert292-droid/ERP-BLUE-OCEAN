import type { Metadata } from "next"
import { PiggyBank, Scale, TrendingDown, TrendingUp } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { ReportExport } from "@/components/reports/report-export"
import { StatCard } from "@/components/shared/stat-card"
import {
  IncomeExpenseChart,
  MonthlyTable,
  SplitDonut,
} from "@/components/finance/finance-charts"
import { batchById, programmeOf } from "@/lib/mock/academics"
import {
  expenseCategories,
  expenses,
  fxToPkr,
  invoiceById,
  payments,
  toPkr,
} from "@/lib/mock/finance"
import { monthlyTotalsWithPayroll } from "@/lib/mock/hr"
import { formatCompact, formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Finance report" }

export default function FinanceReportPage() {
  const months = monthlyTotalsWithPayroll()
  const payroll = months.reduce((n, m) => n + m.payroll, 0)
  const income = months.reduce((n, m) => n + m.income, 0)
  const spent = months.reduce((n, m) => n + m.expenses, 0)
  const net = income - spent

  const byProgramme = new Map<string, number>()
  for (const p of payments) {
    const prog = programmeOf(
      batchById(invoiceById(p.invoiceId)!.batchId).courseId,
    )
    byProgramme.set(
      prog.short,
      (byProgramme.get(prog.short) ?? 0) + toPkr(p.amount, p.currency),
    )
  }
  const programmeData = [...byProgramme].map(([label, value], i) => ({
    key: `p${i}`,
    label,
    value,
  }))
  const categoryData = [
    ...expenseCategories
      .map((c, i) => ({
        key: `c${i}`,
        label: c as string,
        value: expenses
          .filter((e) => e.category === c)
          .reduce((n, e) => n + toPkr(e.amount, e.currency), 0),
      }))
      .filter((c) => c.value > 0),
    { key: "payroll", label: "Payroll (salaries)", value: payroll },
  ]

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
        description={`${first} – ${lastLabel}. Income is fee payments less refunds paid; expenses include paid payroll (gross). SAR and EUR at ${fxToPkr.SAR} and ${fxToPkr.EUR} PKR.`}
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
                name: "Expenses by category",
                rows: categoryData.map((c) => ({
                  Category: c.label,
                  Amount: c.value,
                })),
              },
            ]}
          />
        }
      />
      <div id="report" className="grid gap-0">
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
            value={income ? `${Math.round((net / income) * 100)}%` : "—"}
            icon={Scale}
            hint="net ÷ income"
          />
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>By month</CardTitle>
            <CardDescription>
              Fee income peaks at the start of each intake (Feb and Sep).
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
              <CardTitle>Expenses by category</CardTitle>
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
