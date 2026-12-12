import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Reconciliation } from "@/components/finance/reconciliation"
import { challanAmount } from "@/lib/fees-rules"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listChallans } from "@/server/modules/fees/challans"

export const metadata: Metadata = { title: "Bank reconciliation" }

async function Reconcile() {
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

export default function ReconciliationPage() {
  return (
    <>
      <PageHeader
        title="Bank reconciliation"
        description="Upload the bank's statement export (date, reference, amount). Only exact matches are marked paid."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Reconcile />
      </Suspense>
    </>
  )
}
