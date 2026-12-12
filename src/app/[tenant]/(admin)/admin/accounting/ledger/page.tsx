import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { LedgerView } from "@/components/accounting/ledger-view"
import { NoChart } from "@/components/accounting/no-chart"
import { accountCodes } from "@/lib/accounting-rules"
import { getContext } from "@/server/context/context"
import { ledgerScreenData } from "@/server/modules/accounting/ledger-data"

export const metadata: Metadata = { title: "General ledger" }

async function Ledger() {
  const d = await ledgerScreenData(await getContext())
  if (!d.accounts.length) return <NoChart />
  const start =
    d.accounts.find((a) => a.code === accountCodes.feeIncome)?.code ??
    d.accounts[0]!.code
  return (
    <LedgerView
      id="general-ledger"
      accounts={d.accounts}
      entries={d.entries}
      costCentres={d.costCentres}
      defaultAccount={start}
      defaultFrom={d.yearStart}
      today={d.today}
    />
  )
}

export default function GeneralLedgerPage() {
  return (
    <>
      <PageHeader
        title="General ledger"
        description="Pick any account to see its movements and running balance for a period."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Ledger />
      </Suspense>
    </>
  )
}
