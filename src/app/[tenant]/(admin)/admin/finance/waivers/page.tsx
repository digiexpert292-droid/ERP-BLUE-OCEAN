import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { WaiversManager } from "@/components/finance/approvals"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  adjustableInvoices,
  listWaivers,
} from "@/server/modules/fees/adjustments"

export const metadata: Metadata = { title: "Waivers" }

async function Waivers() {
  const ctx = await getContext()
  const [rows, invoices, canDecide] = await Promise.all([
    listWaivers(ctx),
    adjustableInvoices(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <WaiversManager rows={rows} invoices={invoices} canDecide={canDecide} />
  )
}

export default function WaiversPage() {
  return (
    <>
      <PageHeader
        title="Waivers"
        description="Requests to write off part of what a student owes — charged late fees first. The person who asks can't approve their own request."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Waivers />
      </Suspense>
    </>
  )
}
