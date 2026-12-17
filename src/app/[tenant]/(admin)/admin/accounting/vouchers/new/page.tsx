import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { VoucherEditor } from "@/components/accounting/voucher-editor"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import {
  closedUpTo,
  listAccounts,
  listCostCentres,
} from "@/server/modules/accounting/accounts"

export const metadata: Metadata = { title: "New voucher" }

async function Editor() {
  const ctx = await getContext()
  await requirePermission(ctx, "expenses", "full")
  const [accounts, centres, closed] = await Promise.all([
    listAccounts(ctx),
    listCostCentres(ctx),
    closedUpTo(ctx.db),
  ])
  return (
    <VoucherEditor
      accounts={accounts
        .filter((a) => a.active)
        .map((a) => ({
          code: a.code,
          name: a.name,
          type: a.type,
          isBank: a.isBank,
          isCash: a.isCash,
        }))}
      costCentres={centres.map((c) => ({ code: c.code, name: c.name }))}
      closedUpTo={closed}
      today={campusToday()}
    />
  )
}

export default function NewVoucherPage() {
  return (
    <>
      <BackButton href="/admin/accounting/vouchers" label="Vouchers" />
      <PageHeader
        className="mt-2"
        title="New voucher"
        description="For money matters the app does not post by itself. Fees, expenses, payroll, bills and depreciation make their own vouchers."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Editor />
      </Suspense>
    </>
  )
}
