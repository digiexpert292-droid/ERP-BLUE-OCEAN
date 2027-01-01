import type { Metadata } from "next"
import { Suspense } from "react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { BooksBehind } from "@/components/finance/books-behind"
import { MissingInvoices } from "@/components/finance/missing-invoices"
import { PaymentsTable } from "@/components/finance/finance-tables"
import { IncomeExpenseChart } from "@/components/finance/finance-charts"
import { RecordPaymentAction } from "@/components/finance/record-payment-action"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { spentInMonth } from "@/server/modules/accounting/expenses"
import { booksGap } from "@/server/modules/accounting/postings"
import { monthlyIncomeExpense } from "@/server/modules/accounting/statements"
import { unbilledEnrolments } from "@/server/modules/enrolments/enrolments"
import { financeOverview } from "@/server/modules/fees/stats"

export const metadata: Metadata = { title: "Finance" }

async function Overview() {
  const ctx = await getContext()
  const today = campusToday()
  const month = today.slice(0, 7)
  const f = await financeOverview(ctx, month)
  // Spending only for viewers with expense access (the front desk has none).
  const seeBooks = await canDo(ctx, "expenses", "view")
  const [spent, months, gap] = seeBooks
    ? await Promise.all([
        spentInMonth(ctx, month),
        monthlyIncomeExpense(ctx),
        booksGap(ctx),
      ])
    : [null, null, null]
  const unbilled = (await canDo(ctx, "fees", "full"))
    ? await unbilledEnrolments(ctx)
    : []
  const change = f.collectedLastMonth
    ? Math.round(
        ((f.collected - f.collectedLastMonth) / f.collectedLastMonth) * 100,
      )
    : null
  const approvals = [
    {
      label: "Discount requests",
      href: "/admin/finance/discounts",
      count: f.pending.discounts,
    },
    {
      label: "Waiver requests",
      href: "/admin/finance/discounts?tab=waivers",
      count: f.pending.waivers,
    },
    {
      label: "Refund requests",
      href: "/admin/finance/payments?tab=refunds",
      count: f.pending.refunds,
    },
    {
      label: "Refunds to pay out",
      href: "/admin/finance/payments?tab=refunds",
      count: f.pending.refundsToPay,
    },
  ]

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected this month"
          value={formatMoney(f.collected)}
          icon={Banknote}
          tone="success"
          hint={
            change === null
              ? "no payments last month"
              : `${change >= 0 ? "+" : ""}${change}% on last month`
          }
        />
        <StatCard
          label="Spent this month"
          value={spent === null ? "—" : formatMoney(spent)}
          icon={TrendingDown}
          tone="danger"
          hint={
            spent === null ? "no expense access" : "expenses, bills and payroll"
          }
        />
        <StatCard
          label="Outstanding dues"
          value={formatMoney(f.outstanding)}
          icon={WalletCards}
          tone="ocean"
          hint="on open invoices"
        />
        <StatCard
          label="Overdue"
          value={formatMoney(f.overdue.amount)}
          icon={AlertTriangle}
          tone="warning"
          hint={`${f.overdue.instalments} instalment${f.overdue.instalments === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>Income vs expense</CardTitle>
              <CardDescription>
                PKR, this financial year, from the books
              </CardDescription>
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
            {gap && <BooksBehind gap={gap} />}
            {months ? (
              <IncomeExpenseChart data={months} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Needs expense access.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Waiting on you</CardTitle>
            <CardDescription>
              Someone other than the requester approves.
            </CardDescription>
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
                    {f.overdue.instalments}
                  </span>
                </Link>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      {unbilled.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>
              Students without an invoice ({unbilled.length})
            </CardTitle>
            <CardDescription>
              Enrolled, but no fee has been billed, so they are not in the dues.
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-96 overflow-y-auto">
            <MissingInvoices enrolments={unbilled} showStudent />
          </CardContent>
        </Card>
      )}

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
          <PaymentsTable data={f.recentPayments} toolbar={false} pageSize={6} />
        </CardContent>
      </Card>
    </>
  )
}

export default function FinanceOverviewPage() {
  return (
    <>
      <PageHeader
        title="Finance"
        description="Fees collected, dues, approvals and spending at a glance."
        actions={
          <Suspense fallback={null}>
            <RecordPaymentAction />
          </Suspense>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Overview />
      </Suspense>
    </>
  )
}
