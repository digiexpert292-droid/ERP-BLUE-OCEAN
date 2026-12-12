import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { AlertTriangle, FileText, Plus, WalletCards } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { InvoicesTable } from "@/components/finance/finance-tables"
import { RecordPaymentAction } from "@/components/finance/record-payment-action"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { getContext } from "@/server/context/context"
import { listInvoices } from "@/server/modules/fees/invoices"

export const metadata: Metadata = { title: "Invoices" }

async function Invoices() {
  const invoices = await listInvoices(await getContext())
  const live = invoices.filter((i) => i.status !== "Cancelled")
  const billed = live.reduce((n, i) => n + toPkr(i.total, i.currency), 0)
  const outstanding = live.reduce((n, i) => n + toPkr(i.balance, i.currency), 0)
  const overdue = live.filter((i) => i.status === "Overdue")
  const open = live.filter((i) => i.balance > 0).length
  return (
    <>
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
          hint="all invoices"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(outstanding)}
          icon={WalletCards}
          tone="warning"
          hint={`${open} invoice${open === 1 ? "" : "s"} open`}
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
            data={invoices}
            batches={[...new Set(invoices.map((i) => i.batch))].sort()}
          />
        </CardContent>
      </Card>
    </>
  )
}

export default function InvoicesPage() {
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
            <Suspense fallback={null}>
              <RecordPaymentAction />
            </Suspense>
          </>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Invoices />
      </Suspense>
    </>
  )
}
