import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Payables } from "@/components/accounting/payables"
import { NoChart } from "@/components/accounting/no-chart"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { ledgerAccounts } from "@/server/modules/accounting/books"
import { listBills, listVendors } from "@/server/modules/accounting/payables"

export const metadata: Metadata = { title: "Payables" }

async function Content() {
  const ctx = await getContext()
  const [accounts, bills, vendors, canEdit] = await Promise.all([
    ledgerAccounts(ctx),
    listBills(ctx),
    listVendors(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  if (!accounts.length) return <NoChart />
  return (
    <Payables
      bills={bills}
      vendors={vendors}
      expenseAccounts={accounts.filter((a) => a.type === "Expense" && a.active)}
      today={campusToday()}
      canEdit={canEdit}
    />
  )
}

export default function PayablesPage() {
  return (
    <>
      <PageHeader
        title="Payables"
        description="Bills from vendors, what is still owed, and how overdue it is."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
