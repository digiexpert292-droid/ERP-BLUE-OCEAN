import type { Metadata } from "next"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Clock,
  TrendingDown,
  WalletCards,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { PaymentsTable } from "@/components/finance/finance-tables"
import { IncomeExpenseChart } from "@/components/finance/finance-charts"
import { RecordPaymentDialog } from "@/components/finance/record-payment-dialog"
import {
  discounts,
  dues,
  expenses,
  invoiceContext,
  invoices,
  paymentRows,
  payments,
  refunds,
  sumPkr,
  toPkr,
  nextReceiptNumber,
} from "@/lib/mock/finance"
import { monthlyTotalsWithPayroll } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { TODAY } from "@/lib/time"

export const metadata: Metadata = { title: "Finance" }

export default function FinanceOverviewPage() {
  const month = TODAY.slice(0, 7)
  const collected = sumPkr(payments.filter((p) => p.date.startsWith(month)))
  const spent = sumPkr(expenses.filter((e) => e.date.startsWith(month)))
  const outstanding = dues.reduce(
    (n, d) => n + toPkr(d.outstanding, d.currency),
    0,
  )
  const overdue = dues.filter((d) => d.status === "Overdue")
  const approvals = [
    {
      label: "Discount requests",
      href: "/admin/finance/discounts",
      count: discounts.filter((d) => d.status === "Pending").length,
    },
    {
      label: "Refund requests",
      href: "/admin/finance/refunds",
      count: refunds.filter((r) => r.status === "Pending").length,
    },
    {
      label: "Refunds to pay out",
      href: "/admin/finance/refunds",
      count: refunds.filter((r) => r.status === "Approved").length,
    },
  ]

  return (
    <>
      <PageHeader
        title="Finance"
        description="Fees collected, dues, approvals and spending at a glance."
        actions={
          <RecordPaymentDialog
            receiptNumber={nextReceiptNumber()}
            options={invoices
              .filter((i) => i.status !== "Cancelled")
              .map(invoiceContext)}
          />
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(collected)}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label="Spent this month"
          value={formatMoney(spent)}
          icon={TrendingDown}
          tone="danger"
        />
        <StatCard
          label="Outstanding dues"
          value={formatMoney(outstanding)}
          icon={WalletCards}
          tone="ocean"
          hint={`${dues.length} instalments`}
        />
        <StatCard
          label="Overdue"
          value={formatMoney(
            overdue.reduce((n, d) => n + toPkr(d.outstanding, d.currency), 0),
          )}
          icon={AlertTriangle}
          tone="warning"
          hint={`${new Set(overdue.map((d) => d.studentId)).size} students`}
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Income vs expense</CardTitle>
              <CardDescription>PKR, this academic year</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/admin/reports/finance" />}
            >
              Full report <ArrowRight />
            </Button>
          </CardHeader>
          <CardContent>
            <IncomeExpenseChart data={monthlyTotalsWithPayroll()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Waiting on you</CardTitle>
            <CardDescription>Approvals need Admin.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2">
              {approvals.map((a) => (
                <li key={a.label}>
                  <Link
                    href={a.href}
                    className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:bg-accent/50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Clock className="size-4 text-muted-foreground" />
                      {a.label}
                    </span>
                    <span
                      className={
                        a.count
                          ? "rounded-full bg-warning/15 px-2 text-xs font-semibold text-warning"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      {a.count}
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/admin/finance/dues"
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:bg-accent/50"
                >
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="size-4 text-destructive" />
                    Overdue instalments
                  </span>
                  <span className="rounded-full bg-destructive/10 px-2 text-xs font-semibold text-destructive">
                    {overdue.length}
                  </span>
                </Link>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 py-0">
        <div className="flex items-center justify-between gap-2 border-b p-4">
          <h2 className="font-semibold">Latest payments</h2>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/admin/finance/payments" />}
          >
            All payments <ArrowRight />
          </Button>
        </div>
        <CardContent className="p-4">
          <PaymentsTable
            data={paymentRows().slice(0, 6)}
            toolbar={false}
            pageSize={6}
          />
        </CardContent>
      </Card>
    </>
  )
}
