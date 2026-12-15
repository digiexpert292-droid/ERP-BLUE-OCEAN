import type { Metadata } from "next"
import { Suspense } from "react"
import { BankBookReconciliation } from "@/components/accounting/bank-book-reconciliation"
import { NoChart } from "@/components/accounting/no-chart"
import { Reconciliation } from "@/components/finance/reconciliation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { challanAmount } from "@/lib/fees-rules"
import { addMonths } from "@/lib/finance-rules"
import { campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  MATCH_WINDOW_DAYS,
  reconciliationFor,
} from "@/server/modules/accounting/bank"
import { ledgerAccounts } from "@/server/modules/accounting/books"
import { listChallans } from "@/server/modules/fees/challans"

// One place to match the bank: fee challans paid at the bank (from the
// bank's statement file) and, with accounting on, the bank book for a month.

export const metadata: Metadata = { title: "Bank reconciliation" }

type Query = { month?: string | string[]; account?: string | string[] }

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

async function Challans() {
  const ctx = await getContext()
  const today = campusToday()
  const [challans, canEdit] = await Promise.all([
    listChallans(ctx),
    canDo(ctx, "fees", "full"),
  ])
  const open = challans
    .filter((c) => c.status === "Unpaid" && c.invoiceId)
    .map((c) => ({
      ref: c.number,
      payable: challanAmount(c, today).payable,
      studentName: c.studentName,
    }))
  return <Reconciliation open={open} canEdit={canEdit} />
}

async function BankBook({ q }: { q: Query }) {
  const ctx = await getContext()
  const today = campusToday()
  const [accounts, canEdit] = await Promise.all([
    ledgerAccounts(ctx),
    canDo(ctx, "expenses", "full"),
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

async function Content({ searchParams }: { searchParams: Promise<Query> }) {
  const ctx = await getContext()
  const [q, canSeeBooks] = await Promise.all([
    searchParams,
    canDo(ctx, "expenses", "view"),
  ])
  const withBooks = ctx.modules.has("accounting") && canSeeBooks
  if (!withBooks) return <Challans />
  // Picking a month or bank account in the bank book reloads with them set.
  const tab = q.month || q.account ? "bank-book" : "challans"
  return (
    <Tabs defaultValue={tab}>
      <TabsList className="mb-4">
        <TabsTrigger value="challans" className="px-3">
          Fee challans
        </TabsTrigger>
        <TabsTrigger value="bank-book" className="px-3">
          Bank book
        </TabsTrigger>
      </TabsList>
      <TabsContent value="challans">
        <Suspense fallback={<DetailSkeleton />}>
          <Challans />
        </Suspense>
      </TabsContent>
      <TabsContent value="bank-book">
        <Suspense fallback={<DetailSkeleton />}>
          <BankBook q={q} />
        </Suspense>
      </TabsContent>
    </Tabs>
  )
}

export default function ReconciliationPage({
  searchParams,
}: PageProps<"/[tenant]/admin/finance/reconciliation">) {
  return (
    <>
      <PageHeader
        title="Bank reconciliation"
        description="Fee challans: upload the bank's statement export and exact matches are marked paid. Bank book: the month's bank book against the bank's statement."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  )
}
