// General ledger tab of the Statements page.
import { LedgerView } from "@/components/accounting/ledger-view"
import { NoChart } from "@/components/accounting/no-chart"
import { accountCodes } from "@/lib/accounting-rules"
import { getContext } from "@/server/context/context"
import { ledgerScreenData } from "@/server/modules/accounting/ledger-data"

export async function LedgerTab() {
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
