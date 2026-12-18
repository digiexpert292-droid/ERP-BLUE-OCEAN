import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { BackButton } from "@/components/shared/profile-header"
import { PrintButton } from "@/components/shared/print-button"
import { ReceiptView } from "@/components/finance/shared"
import { VoidReceiptDialog } from "@/components/finance/void-receipt-dialog"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { getReceipt } from "@/server/modules/fees/payments"

export const metadata: Metadata = { title: "Receipt" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const [r, canEdit] = await Promise.all([
    getReceipt(ctx, id),
    canDo(ctx, "fees", "full"),
  ])
  if (!r) notFound()
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <BackButton href="/admin/finance/payments" label="Payments" />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/admin/finance/invoices/${r.invoiceId}`} />}
          >
            <FileText /> Invoice {r.invoiceNumber}
          </Button>
          <PrintButton targetId="receipt" label="Print receipt" />
          {canEdit && !r.voidedOn && (
            <VoidReceiptDialog
              paymentId={r.paymentId}
              number={r.data.receipt}
            />
          )}
        </div>
      </div>
      {r.voidedOn && (
        <p className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          This receipt was voided on {formatDate(r.voidedOn)}; its money is no
          longer counted on the invoice.
        </p>
      )}
      <div id="receipt">
        <ReceiptView data={r.data} voided={!!r.voidedOn} />
      </div>
    </>
  )
}

export default function ReceiptPage({
  params,
}: PageProps<"/[tenant]/admin/finance/payments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
