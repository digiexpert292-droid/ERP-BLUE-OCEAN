import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, FileText, Plus, WalletCards } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { InvoicesTable } from "@/components/finance/finance-tables"
import { RecordPaymentDialog } from "@/components/finance/record-payment-dialog"
import { batches } from "@/lib/mock/academics"
import {
  invoiceContext,
  invoiceRows,
  invoices,
  toPkr,
  nextReceiptNumber,
} from "@/lib/mock/finance"
import { formatMoney } from "@/lib/format"

export const metadata: Metadata = { title: "Invoices" }

export default function InvoicesPage() {
  const live = invoices.filter((i) => i.status !== "Cancelled")
  const billed = live.reduce((n, i) => n + toPkr(i.total, i.currency), 0)
  const outstanding = live.reduce((n, i) => n + toPkr(i.balance, i.currency), 0)
  const overdue = live.filter((i) => i.status === "Overdue")
  return (
    <>
      <PageHeader
        title="Invoices"
        description="Created automatically from each enrolment's fee plan, with instalments."
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/admin/enrolments/new" />}
            >
              <Plus /> New enrolment
            </Button>
            <RecordPaymentDialog
              receiptNumber={nextReceiptNumber()}
              options={live.map(invoiceContext)}
            />
          </>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Invoices"
          value={String(live.length)}
          icon={FileText}
          hint={`${invoices.length - live.length} cancelled`}
        />
        <StatCard
          label="Billed"
          value={formatMoney(billed)}
          icon={WalletCards}
          tone="ocean"
          hint="PKR equivalent"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(outstanding)}
          icon={WalletCards}
          tone="warning"
          hint={`${live.filter((i) => i.balance > 0).length} invoices open`}
        />
        <StatCard
          label="Overdue"
          value={String(overdue.length)}
          icon={AlertTriangle}
          tone="danger"
          hint="invoices with a missed instalment"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <InvoicesTable
            data={invoiceRows()}
            batches={[
              ...new Set(
                invoices.map(
                  (i) => batches.find((b) => b.id === i.batchId)!.code,
                ),
              ),
            ]}
          />
        </CardContent>
      </Card>
    </>
  )
}
