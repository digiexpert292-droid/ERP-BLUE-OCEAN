import type { Metadata } from "next"
import { Suspense } from "react"
import { PageTabs } from "@/components/shared/page-tabs"
import { RefundsTab } from "./refunds-tab"
import { Banknote, CalendarDays, Receipt, Smartphone } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { PaymentsTable } from "@/components/finance/finance-tables"
import { RecordPaymentAction } from "@/components/finance/record-payment-action"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listPayments } from "@/server/modules/fees/payments"

export const metadata: Metadata = { title: "Payments & refunds" }

async function Payments() {
  const ctx = await getContext()
  const today = campusToday()
  const payments = await listPayments(ctx)
  const live = payments.filter((p) => !p.voided)
  const sum = (list: typeof live) =>
    list.reduce((n, p) => n + toPkr(p.amount, p.currency), 0)
  const month = live.filter((p) => p.date.startsWith(today.slice(0, 7)))
  const todays = live.filter((p) => p.date === today)
  const digital = month.filter((p) => p.method !== "Cash")
  const year = live.filter((p) => p.date.startsWith(today.slice(0, 4)))
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(sum(month))}
          icon={Banknote}
          tone="success"
          hint={`${month.length} payments`}
        />
        <StatCard
          label="Today"
          value={formatMoney(sum(todays))}
          icon={CalendarDays}
          tone="ocean"
          hint={`${todays.length} payments`}
        />
        <StatCard
          label="Digital this month"
          value={`${month.length ? Math.round((digital.length / month.length) * 100) : 0}%`}
          icon={Smartphone}
          hint="bank, card, online, cheque"
        />
        <StatCard
          label="Receipts issued"
          value={String(year.length)}
          icon={Receipt}
          hint={`this year · ${payments.length - live.length} voided`}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <PaymentsTable data={payments} />
        </CardContent>
      </Card>
    </>
  )
}

export default function PaymentsPage({
  searchParams,
}: PageProps<"/[tenant]/admin/finance/payments">) {
  return (
    <>
      <PageHeader
        title="Payments & refunds"
        description="Every fee payment with its receipt, and refunds from request to payout."
        actions={
          <Suspense fallback={null}>
            <RecordPaymentAction />
          </Suspense>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <PageTabs
          searchParams={searchParams}
          tabs={[
            { value: "payments", label: "Payments", content: <Payments /> },
            { value: "refunds", label: "Refunds", content: <RefundsTab /> },
          ]}
        />
      </Suspense>
    </>
  )
}
