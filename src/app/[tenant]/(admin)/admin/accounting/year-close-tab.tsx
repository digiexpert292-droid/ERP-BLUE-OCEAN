// Year close tab of the Chart of accounts page.
import { YearClose } from "@/components/accounting/year-close"
import { NoChart } from "@/components/accounting/no-chart"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { ledgerAccounts } from "@/server/modules/accounting/books"
import { listYearViews } from "@/server/modules/accounting/year-close"

export async function YearCloseTab() {
  const ctx = await getContext()
  const [years, accounts, canEdit] = await Promise.all([
    listYearViews(ctx),
    ledgerAccounts(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!years.length || !accounts.length) return <NoChart />
  return <YearClose years={years} accounts={accounts} canEdit={canEdit} />
}
