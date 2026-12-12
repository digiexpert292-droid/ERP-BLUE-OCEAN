import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { feesTenant } from "../fees"

export const metadata: Metadata = { title: "Pay fees" }

/**
 * Online payment links start once a payment gateway is connected. Cache
 * Components needs at least one entry to validate the route, so a
 * placeholder ref is prerendered.
 */
export function generateStaticParams() {
  return [{ ref: "no-link" }]
}

async function PayPageContent({ params }: PageProps<"/[tenant]/pay/[ref]">) {
  await feesTenant(params)
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Pay fees" />
      <Card className="p-6 text-sm text-muted-foreground">
        Online payment is coming soon. Please pay at the bank with your fee
        challan, or at the institute&apos;s fee counter.
      </Card>
    </div>
  )
}

export default function PayPage(props: PageProps<"/[tenant]/pay/[ref]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <PayPageContent {...props} />
    </Suspense>
  )
}
