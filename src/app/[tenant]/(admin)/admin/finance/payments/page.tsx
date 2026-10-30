import type { Metadata } from "next"
import { Banknote, CalendarDays, Receipt, Smartphone } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { PaymentsTable } from "@/components/finance/finance-tables"
import { RecordPaymentDialog } from "@/components/finance/record-payment-dialog"
import {
  invoiceContext,
  invoices,
  paymentRows,
  payments,
  sumPkr,
  nextReceiptNumber,
} from "@/lib/mock/finance"
import { formatMoney } from "@/lib/format"
import { TODAY } from "@/lib/time"

export const metadata: Metadata = { title: "Payments" }

export default function PaymentsPage() {
  const month = payments.filter((p) => p.date.startsWith(TODAY.slice(0, 7)))
  const today = payments.filter((p) => p.date === TODAY)
  const digital = month.filter((p) => p.method !== "Cash")
  return (
    <>
      <PageHeader
        title="Payments"
        description="Every fee payment with its receipt. Click a receipt to view or print it."
        actions={
          <RecordPaymentDialog
            receiptNumber={nextReceiptNumber()}
            options={invoices
              .filter((i) => i.status !== "Cancelled")
              .map(invoiceContext)}
          />
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(sumPkr(month))}
          icon={Banknote}
          tone="success"
          hint={`${month.length} payments`}
        />
        <StatCard
          label="Today"
          value={formatMoney(sumPkr(today))}
          icon={CalendarDays}
          tone="ocean"
          hint={`${today.length} payments`}
        />
        <StatCard
          label="Digital this month"
          value={`${month.length ? Math.round((digital.length / month.length) * 100) : 0}%`}
          icon={Smartphone}
          hint="bank, card, online, cheque"
        />
        <StatCard
          label="Receipts issued"
          value={String(payments.length)}
          icon={Receipt}
          hint="this year"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <PaymentsTable data={paymentRows()} />
        </CardContent>
      </Card>
    </>
  )
}
