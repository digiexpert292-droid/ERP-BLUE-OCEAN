import type { Metadata } from "next"
import { Suspense } from "react"
import { PageTabs } from "@/components/shared/page-tabs"
import { BudgetsTab } from "./budgets-tab"
import { LedgerTab } from "./ledger-tab"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { FinancialStatements } from "@/components/accounting/financial-statements"
import { NoChart } from "@/components/accounting/no-chart"
import { addMonths } from "@/lib/finance-rules"
import { monthEnd } from "@/lib/accounting-rules"
import { getContext } from "@/server/context/context"
import { listFinancialYears } from "@/server/modules/accounting/accounts"
import { ledgerScreenData } from "@/server/modules/accounting/ledger-data"

export const metadata: Metadata = { title: "Statements & ledger" }

async function Statements() {
  const ctx = await getContext()
  const [d, years] = await Promise.all([
    ledgerScreenData(ctx),
    listFinancialYears(ctx),
  ])
  if (!d.accounts.length) return <NoChart />
  const lastMonth = addMonths(`${d.today.slice(0, 7)}-01`, -1).slice(0, 7)
  const presets = [
    { label: "Year to date", from: d.yearStart, to: d.today },
    { label: "This month", from: `${d.today.slice(0, 7)}-01`, to: d.today },
    { label: "Last month", from: `${lastMonth}-01`, to: monthEnd(lastMonth) },
    ...years
      .filter((y) => y.closed)
      .map((y) => ({ label: y.name, from: y.startsOn, to: y.endsOn })),
  ]
  return (
    <FinancialStatements
      accounts={d.accounts}
      entries={d.entries}
      costCentres={d.costCentres}
      presets={presets}
    />
  )
}

export default function StatementsPage({
  searchParams,
}: PageProps<"/[tenant]/admin/accounting/statements">) {
  return (
    <>
      <PageHeader
        title="Statements & ledger"
        description="Trial balance, profit & loss, balance sheet, any account's ledger, and budgets. Amounts are in PKR."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <PageTabs
          searchParams={searchParams}
          tabs={[
            {
              value: "statements",
              label: "Statements",
              content: <Statements />,
            },
            {
              value: "ledger",
              label: "General ledger",
              content: <LedgerTab />,
            },
            { value: "budgets", label: "Budgets", content: <BudgetsTab /> },
          ]}
        />
      </Suspense>
    </>
  )
}
