import type { Metadata } from "next"
import { CalendarClock, CheckCircle2, CreditCard, Landmark } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  PayOnlineButton,
  ReceiptDialog,
} from "@/components/finance/student-fees"
import {
  feeSummaryFor,
  receiptDataFor,
  invoicesForStudent,
  paymentsForStudent,
} from "@/lib/mock/finance"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { TenantText } from "@/components/layout/tenant-provider"

export const metadata: Metadata = { title: "Fees" }

export default function StudentFeesPage() {
  const s = studentById(CURRENT_STUDENT_ID)!
  const fee = feeSummaryFor(s)
  const money = (n: number) => formatMoney(n, fee.currency)
  const live = invoicesForStudent(s.id).filter((i) => i.status !== "Cancelled")
  const paid = [...paymentsForStudent(s.id)].reverse()
  const pct = fee.total ? Math.round((fee.paid / fee.total) * 100) : 0

  return (
    <>
      <PageHeader
        title="Fees"
        description="Your invoice, instalments and receipts."
        actions={
          fee.balance > 0 && (
            <PayOnlineButton
              amount={money(
                fee.nextDue
                  ? fee.nextDue.amount + fee.nextDue.lateFee - fee.nextDue.paid
                  : fee.balance,
              )}
            />
          )
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Paid"
          value={money(fee.paid)}
          icon={CheckCircle2}
          tone="success"
          hint={`${pct}% of ${money(fee.total)}`}
        />
        <StatCard
          label="Balance"
          value={money(fee.balance)}
          icon={CreditCard}
          tone={
            fee.status === "Overdue"
              ? "danger"
              : fee.balance
                ? "warning"
                : "success"
          }
          hint={
            fee.status === "Overdue" ? "an instalment is overdue" : undefined
          }
        />
        <StatCard
          label="Next due"
          value={
            fee.nextDue
              ? money(
                  fee.nextDue.amount + fee.nextDue.lateFee - fee.nextDue.paid,
                )
              : "—"
          }
          icon={CalendarClock}
          tone="ocean"
          hint={fee.nextDue ? `on ${formatDate(fee.nextDue.due)}` : "all paid"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          {live.map((inv) => (
            <Card key={inv.id} className="gap-0 py-0">
              <div className="border-b p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Invoice {inv.id}</h2>
                  <StatusBadge status={inv.status} />
                </div>
                <Progress value={pct} className="mt-3" />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {money(inv.paid)} of {money(inv.total)} paid
                  {inv.discount > 0 &&
                    ` · includes ${money(inv.discount)} scholarship`}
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
                        {formatDate(i.due)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(i.amount + i.lateFee)}
                        {i.paid > 0 && i.paid < i.amount && (
                          <span className="block text-xs text-muted-foreground">
                            {money(i.paid)} paid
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
          ))}

          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <h2 className="font-semibold">Payments & receipts</h2>
            </div>
            {paid.length ? (
              <ul className="divide-y">
                {paid.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="leading-tight">
                      <p className="font-medium tabular-nums">
                        {formatMoney(p.amount, p.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(p.date)} · {p.method}
                      </p>
                    </div>
                    <ReceiptDialog data={receiptDataFor(p)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">
                No payments yet.
              </p>
            )}
          </Card>
        </div>

        <Card className="h-fit">
          <CardContent className="grid gap-3 text-sm">
            <SectionTitle
              title="Pay by bank transfer"
              description="Write your student ID in the transfer note."
            />
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <Landmark className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <dl className="grid gap-1">
                <dt className="text-xs text-muted-foreground">Account title</dt>
                <dd className="font-medium">
                  <TenantText field="bankTitle" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">Bank</dt>
                <dd>
                  <TenantText field="bankName" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">IBAN</dt>
                <dd className="font-mono text-xs">
                  <TenantText field="iban" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">
                  Reference
                </dt>
                <dd className="font-mono">{s.id}</dd>
              </dl>
            </div>
            <p className="text-xs text-muted-foreground">
              Placeholder account details until the institute confirms them. A
              late fee is added 7 days after a due date. Ask Accounts if you
              need a payment plan.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
