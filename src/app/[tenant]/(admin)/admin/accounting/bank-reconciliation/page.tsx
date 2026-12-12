import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BankBookReconciliation } from "@/components/accounting/bank-book-reconciliation"
import { NoChart } from "@/components/accounting/no-chart"
import { addMonths } from "@/lib/finance-rules"
import { campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  MATCH_WINDOW_DAYS,
  reconciliationFor,
} from "@/server/modules/accounting/bank"
import { ledgerAccounts } from "@/server/modules/accounting/books"

export const metadata: Metadata = { title: "Bank book reconciliation" }

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

async function Content({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string | string[]
    account?: string | string[]
  }>
}) {
  const ctx = await getContext()
  const today = campusToday()
  const [accounts, canEdit, q] = await Promise.all([
    ledgerAccounts(ctx),
    canDo(ctx, "expenses", "full"),
    searchParams,
  ])
  const banks = accounts.filter((a) => a.isBank && a.active)
  if (!banks.length) return <NoChart />
  // Default: last month, the one usually reconciled.
  const asked = one(q.month)
  const month =
    asked && /^\d{4}-\d{2}$/.test(asked) && asked <= today.slice(0, 7)
      ? asked
      : addMonths(`${today.slice(0, 7)}-01`, -1).slice(0, 7)
  const account = banks.find((b) => b.code === one(q.account)) ?? banks[0]!
  const rec = await reconciliationFor(ctx, account.code, month)
  return (
    <BankBookReconciliation
      rec={rec}
      monthLabel={formatDate(`${month}-01`, { month: "long", year: "numeric" })}
      banks={banks.map((b) => ({ code: b.code, name: b.name }))}
      today={today}
      canEdit={canEdit}
      windowDays={MATCH_WINDOW_DAYS}
    />
  )
}

export default function BankBookReconciliationPage({
  searchParams,
}: PageProps<"/[tenant]/admin/accounting/bank-reconciliation">) {
  return (
    <>
      <PageHeader
        title="Bank book reconciliation"
        description="The bank book for a month against the bank's statement. Leftovers explain the difference between the two balances."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  )
}
