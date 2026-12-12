import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { YearClose } from "@/components/accounting/year-close"
import { NoChart } from "@/components/accounting/no-chart"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { ledgerAccounts } from "@/server/modules/accounting/books"
import { listYearViews } from "@/server/modules/accounting/year-close"

export const metadata: Metadata = { title: "Year close" }

async function Content() {
  const ctx = await getContext()
  const [years, accounts, canEdit] = await Promise.all([
    listYearViews(ctx),
    ledgerAccounts(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!years.length || !accounts.length) return <NoChart />
  return <YearClose years={years} accounts={accounts} canEdit={canEdit} />
}

export default function YearClosePage() {
  return (
    <>
      <PageHeader
        title="Year close"
        description="Closing a financial year moves its income and expenses into retained earnings and locks it against new vouchers."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
