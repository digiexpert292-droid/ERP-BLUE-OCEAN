import type { Metadata } from "next"
import { Link2 } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Payment links" }

export default function PaymentLinksPage() {
  return (
    <>
      <PageHeader
        title="Payment links"
        description="Links parents get by SMS to pay a fee online."
      />
      <EmptyState
        icon={Link2}
        title="Payment links are coming soon"
        description="They start once an online payment gateway is chosen and connected. Until then parents pay at the bank with a challan, or at the fee counter."
      />
    </>
  )
}
