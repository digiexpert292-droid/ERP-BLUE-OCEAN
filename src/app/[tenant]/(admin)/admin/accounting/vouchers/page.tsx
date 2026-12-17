import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { VouchersTable } from "@/components/accounting/vouchers-table"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listAccounts } from "@/server/modules/accounting/accounts"
import { listEntries } from "@/server/modules/accounting/journal"

export const metadata: Metadata = { title: "Vouchers" }

async function Vouchers() {
  const ctx = await getContext()
  const today = campusToday()
  const [entries, accounts, canEdit] = await Promise.all([
    listEntries(ctx),
    listAccounts(ctx),
    canDo(ctx, "expenses", "full"),
  ])
  return (
    <VouchersTable
      entries={entries}
      accounts={accounts.map((a) => ({
        code: a.code,
        name: a.name,
        type: a.type,
        isBank: a.isBank,
        isCash: a.isCash,
      }))}
      today={today}
      canEdit={canEdit}
    />
  )
}

export default function VouchersPage() {
  return (
    <>
      <PageHeader
        title="Vouchers"
        description="Journal, cash and bank vouchers. Fees, expenses, payroll, bills and depreciation post here by themselves."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Vouchers />
      </Suspense>
    </>
  )
}
