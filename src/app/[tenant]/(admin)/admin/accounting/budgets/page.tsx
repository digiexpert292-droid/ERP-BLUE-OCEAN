import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Budgets } from "@/components/accounting/budgets"
import { NoChart } from "@/components/accounting/no-chart"
import { completeMonths } from "@/lib/accounting-rules"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listCostCentres } from "@/server/modules/accounting/accounts"
import { listBudgets } from "@/server/modules/accounting/budgets"

export const metadata: Metadata = { title: "Budgets" }

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ year?: string | string[] }>
}) {
  const ctx = await getContext()
  const today = campusToday()
  const q = await searchParams
  const yearId = Array.isArray(q.year) ? q.year[0] : q.year
  const [data, centres, canEdit] = await Promise.all([
    listBudgets(ctx, yearId),
    listCostCentres(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!data || !data.lines.length) return <NoChart />
  const upTo = data.year.endsOn < today ? data.year.endsOn : today
  return (
    <Budgets
      key={data.year.id}
      initial={data.lines}
      yearId={data.year.id}
      yearName={data.year.name}
      monthsGone={completeMonths(data.year.startsOn, upTo)}
      canEdit={canEdit && !data.year.closed}
      centres={centres.map((c) => ({ code: c.code, name: c.name }))}
    />
  )
}

export default function BudgetsPage({
  searchParams,
}: PageProps<"/[tenant]/admin/accounting/budgets">) {
  return (
    <>
      <PageHeader
        title="Budgets"
        description="Yearly expense budgets per account and cost centre, against what has been spent so far."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  )
}
