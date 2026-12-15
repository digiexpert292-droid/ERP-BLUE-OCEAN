"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DonutChart, GroupedBarChart } from "@/components/charts"
import { DataTable } from "@/components/shared/data-table"
import { formatCompact, formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

// Chart props include formatter functions, so they are set here on the client side.

export type MonthRow = {
  month: string
  label: string
  income: number
  expenses: number
  /** Paid payroll inside `expenses`, when known. */
  payroll?: number
  net: number
}

export function IncomeExpenseChart({ data }: { data: MonthRow[] }) {
  return (
    <GroupedBarChart
      data={data}
      xKey="label"
      yFormatter={formatCompact}
      emptyMessage="Nothing posted to the books yet. Fees and expenses show here once the chart of accounts is set up under Accounting."
      series={[
        { key: "income", label: "Income (PKR)", color: "var(--chart-2)" },
        { key: "expenses", label: "Expenses (PKR)", color: "var(--chart-4)" },
      ]}
    />
  )
}

export function SplitDonut({
  data,
  center,
  sub,
}: {
  data: { key: string; label: string; value: number }[]
  center: string
  sub: string
}) {
  return (
    <DonutChart
      data={data}
      centerLabel={center}
      centerSubLabel={sub}
      emptyMessage="Nothing posted yet."
    />
  )
}

const monthColumns: ColumnDef<MonthRow>[] = [
  { accessorKey: "month", header: "Month" },
  {
    accessorKey: "income",
    header: "Income",
    cell: ({ getValue }) => (
      <span className="tabular-nums">{formatMoney(getValue<number>())}</span>
    ),
  },
  {
    accessorKey: "payroll",
    header: "Payroll",
    cell: ({ getValue }) => (
      <span className="tabular-nums">
        {formatMoney(getValue<number>() ?? 0)}
      </span>
    ),
  },
  {
    accessorKey: "expenses",
    header: "Total expenses",
    cell: ({ getValue }) => (
      <span className="tabular-nums">{formatMoney(getValue<number>())}</span>
    ),
  },
  {
    accessorKey: "net",
    header: "Net",
    cell: ({ getValue }) => (
      <span
        className={cn(
          "font-medium tabular-nums",
          getValue<number>() < 0 ? "text-destructive" : "text-success",
        )}
      >
        {formatMoney(getValue<number>())}
      </span>
    ),
  },
]

export function MonthlyTable({ data }: { data: MonthRow[] }) {
  return (
    <DataTable
      columns={monthColumns}
      data={[...data].reverse()}
      exportFileName="income-vs-expense"
      searchPlaceholder="Search month…"
      pageSize={12}
    />
  )
}
