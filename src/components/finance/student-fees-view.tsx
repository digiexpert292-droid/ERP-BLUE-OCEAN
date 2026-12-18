import Link from "next/link"
import { CalendarClock, CheckCircle2, CreditCard } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { ReceiptDialog } from "@/components/finance/student-fees"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import type { StudentFees } from "@/server/modules/fees/stats"

/**
 * A student's fees: totals, each invoice with its instalments, and receipts.
 * Shared by the student profile (with links into Finance), the student
 * portal and the parent portal.
 */
export function StudentFeesView({
  fees,
  linkInvoices = false,
}: {
  fees: StudentFees
  /** Admin view: invoice numbers link to the invoice page. */
  linkInvoices?: boolean
}) {
  const money = (n: number) => formatMoney(n, fees.currency)
  const pct = fees.total ? Math.round((fees.paid / fees.total) * 100) : 0
  const live = fees.invoices.filter((i) => i.status !== "Cancelled")

  if (!fees.invoices.length)
    return (
      <EmptyState
        icon={CreditCard}
        title="No fees yet"
        description="Invoices and payments appear here once the student is enrolled on a course with a fee plan."
      />
    )

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Paid"
          value={money(fees.paid)}
          icon={CheckCircle2}
          tone="success"
          hint={`${pct}% of ${money(fees.total)}`}
        />
        <StatCard
          label="Balance"
          value={money(fees.balance)}
          icon={CreditCard}
          tone={
            fees.status === "Overdue"
              ? "danger"
              : fees.balance
                ? "warning"
                : "success"
          }
          hint={
            fees.status === "Overdue" ? "an instalment is overdue" : undefined
          }
        />
        <StatCard
          label="Next due"
          value={
            fees.nextDue
              ? formatMoney(fees.nextDue.amount, fees.nextDue.currency)
              : "—"
          }
          icon={CalendarClock}
          tone="ocean"
          hint={
            fees.nextDue ? `on ${formatDate(fees.nextDue.dueOn)}` : "all paid"
          }
        />
      </div>

      {live.map((inv) => {
        const m = (n: number) => formatMoney(n, inv.currency)
        const done = inv.total ? Math.round((inv.paid / inv.total) * 100) : 0
        return (
          <Card key={inv.id} className="gap-0 py-0">
            <div className="border-b p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                  Invoice{" "}
                  {linkInvoices ? (
                    <Link
                      href={`/admin/finance/invoices/${inv.id}`}
                      className="font-mono hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {inv.number}
                    </Link>
                  ) : (
                    <span className="font-mono">{inv.number}</span>
                  )}
                </h2>
                <StatusBadge status={inv.status} />
              </div>
              <Progress value={done} className="mt-3" />
              <p className="mt-1.5 text-xs text-muted-foreground">
                {m(inv.paid)} of {m(inv.total)} paid
                {inv.discount > 0 && ` · includes ${m(inv.discount)} discount`}
              </p>
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Instalment</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inv.instalments.map((i) => (
                  <TableRow key={i.seq}>
                    <TableCell className="font-medium">{i.label}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(i.dueOn)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m(i.amount + i.lateFee)}
                      {i.paid > 0 && i.paid < i.amount + i.lateFee && (
                        <span className="block text-xs text-muted-foreground">
                          {m(i.paid)} paid
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={i.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )
      })}

      <Card className="gap-0 py-0">
        <div className="border-b p-4">
          <h2 className="font-semibold">Payments & receipts</h2>
        </div>
        {fees.receipts.length ? (
          <ul className="divide-y">
            {fees.receipts.map((p) => (
              <li
                key={p.paymentId}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div className="leading-tight">
                  <p className="font-medium tabular-nums">
                    {formatMoney(p.amount, p.currency)}
                    {p.voided && (
                      <span className="ml-1.5 text-xs font-normal text-destructive">
                        Void
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(p.date)} · {p.method}
                  </p>
                </div>
                {p.data && <ReceiptDialog data={p.data} voided={p.voided} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No payments yet.</p>
        )}
      </Card>
    </div>
  )
}
