import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { FixedAssets } from "@/components/accounting/fixed-assets"
import { NoChart } from "@/components/accounting/no-chart"
import { accountCodes } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listCostCentres } from "@/server/modules/accounting/accounts"
import { listAssets, nextRunMonth } from "@/server/modules/accounting/assets"
import { ledgerAccounts } from "@/server/modules/accounting/books"

export const metadata: Metadata = { title: "Fixed assets" }

async function Content() {
  const ctx = await getContext()
  const [accounts, assets, centres, runMonth, canEdit] = await Promise.all([
    ledgerAccounts(ctx),
    listAssets(ctx),
    listCostCentres(ctx),
    nextRunMonth(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!accounts.length) return <NoChart />
  // Fixed-asset accounts are the asset categories.
  const categories = accounts.filter(
    (a) =>
      a.type === "Asset" &&
      a.active &&
      !a.isBank &&
      !a.isCash &&
      a.code.startsWith("15") &&
      a.code !== accountCodes.accumulatedDepreciation,
  )
  return (
    <FixedAssets
      initial={assets}
      accounts={accounts}
      categories={categories}
      costCentres={centres.map((c) => ({ code: c.code, name: c.name }))}
      runMonth={runMonth}
      today={campusToday()}
      canEdit={canEdit}
    />
  )
}

export default function FixedAssetsPage() {
  return (
    <>
      <PageHeader
        title="Fixed assets"
        description="The asset register with depreciation to date and book value. Depreciation posts once a month."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
