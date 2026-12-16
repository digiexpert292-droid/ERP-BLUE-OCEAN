import type { Metadata } from "next"
import { Suspense } from "react"
import { YearCloseTab } from "./year-close-tab"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import {
  ChartOfAccounts,
  CostCentres,
} from "@/components/accounting/chart-of-accounts"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  currentYear,
  listAccounts,
  listCostCentres,
} from "@/server/modules/accounting/accounts"

export const metadata: Metadata = { title: "Chart of accounts" }

async function Chart({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { tab } = await searchParams
  const open = ["centres", "year-close"].includes(String(tab))
    ? String(tab)
    : "accounts"
  const ctx = await getContext()
  const [accounts, centres, year, canEdit] = await Promise.all([
    listAccounts(ctx),
    listCostCentres(ctx),
    currentYear(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  return (
    <>
      {year && (
        <p className="mb-4 text-sm text-muted-foreground">
          Financial year: <span className="font-medium">{year.name}</span>
        </p>
      )}
      <Tabs defaultValue={open}>
        <TabsList className="mb-4">
          <TabsTrigger value="accounts" className="px-3">
            Accounts
          </TabsTrigger>
          <TabsTrigger value="centres" className="px-3">
            Cost centres
          </TabsTrigger>
          <TabsTrigger value="year-close" className="px-3">
            Year close
          </TabsTrigger>
        </TabsList>
        <TabsContent value="accounts">
          <ChartOfAccounts rows={accounts} canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="centres">
          <CostCentres rows={centres} canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="year-close">
          <Suspense fallback={<DetailSkeleton />}>
            <YearCloseTab />
          </Suspense>
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function ChartOfAccountsPage({
  searchParams,
}: PageProps<"/[tenant]/admin/accounting">) {
  return (
    <>
      <PageHeader
        title="Chart of accounts"
        description="Every account the books post to, with its balance. Amounts are in PKR."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Chart searchParams={searchParams} />
      </Suspense>
    </>
  )
}
