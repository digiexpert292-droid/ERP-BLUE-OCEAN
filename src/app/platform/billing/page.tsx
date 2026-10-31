import type { Metadata } from "next"
import { AlertTriangle, CalendarClock, TrendingUp, Wallet } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  BillingTable,
  type BillingRow,
} from "@/components/platform/billing-table"
import { MrrTrendChart } from "@/components/platform/platform-charts"
import {
  platformInvoices,
  revenueByMonth,
  tenantStats,
} from "@/lib/mock/platform"
import { tenants } from "@/lib/mock/tenants"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Billing" }

const THIS_MONTH = "2026-10"

const dunning = [
  { when: "3 days before due", what: "Friendly reminder email to the admin" },
  { when: "On the due date", what: "Reminder email and in-app notice" },
  { when: "7 days overdue", what: "Second reminder, account marked past due" },
  {
    when: "30 days overdue",
    what: "Institute suspended until paid (data kept)",
  },
]

export default function BillingPage() {
  const sum = (status: BillingRow["status"], month?: string) =>
    platformInvoices
      .filter((i) => i.status === status && (!month || i.month === month))
      .reduce((n, i) => n + i.amount, 0)
  const mrr = tenantStats.reduce((n, s) => n + s.mrr, 0)
  const rows: BillingRow[] = platformInvoices.toReversed().map((i) => ({
    ...i,
    institute:
      tenants.find((t) => t.slug === i.slug)?.branding.displayName ?? i.slug,
    monthLabel: formatDate(`${i.month}-01`, {
      month: "short",
      year: "numeric",
    }),
  }))

  return (
    <>
      <PageHeader
        title="Billing"
        description="Invoices to institutes, payments and reminders. Amounts in PKR."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(sum("Paid", THIS_MONTH))}
          icon={Wallet}
          tone="success"
        />
        <StatCard
          label="Due"
          value={formatMoney(sum("Due"))}
          icon={CalendarClock}
          tone="ocean"
        />
        <StatCard
          label="Overdue"
          value={formatMoney(sum("Overdue"))}
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          label="Annual run rate"
          value={formatMoney(mrr * 12)}
          icon={TrendingUp}
          hint="MRR × 12"
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Invoiced per month</CardDescription>
          </CardHeader>
          <CardContent>
            <MrrTrendChart data={revenueByMonth} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reminder rules</CardTitle>
            <CardDescription>Run automatically once live</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3">
              {dunning.map((d, i) => (
                <li key={d.when} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-medium">{d.when}</span>
                    <span className="block text-xs text-muted-foreground">
                      {d.what}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      <BillingTable rows={rows} />
    </>
  )
}
