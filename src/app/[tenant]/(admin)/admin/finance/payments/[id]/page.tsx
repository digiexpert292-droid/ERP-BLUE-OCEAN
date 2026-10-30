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
import { paymentById, payments, receiptDataFor } from "@/lib/mock/finance"

export function generateStaticParams() {
  return payments.map((p) => ({ id: p.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/finance/payments/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: paymentById(id)?.receipt ?? "Receipt" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const p = paymentById(id)
  if (!p) notFound()
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <BackButton href="/admin/finance/payments" label="Payments" />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/admin/finance/invoices/${p.invoiceId}`} />}
          >
            <FileText /> Invoice {p.invoiceId}
          </Button>
          <PrintButton targetId="receipt" label="Print receipt" />
        </div>
      </div>
      <div id="receipt">
        <ReceiptView data={receiptDataFor(p)} />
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
