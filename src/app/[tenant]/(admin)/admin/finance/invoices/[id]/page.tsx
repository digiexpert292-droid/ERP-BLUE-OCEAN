import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { CalendarDays, FileText, GraduationCap, Tag } from "lucide-react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SectionTitle } from "@/components/shared/info-list"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  PrintButton,
  ReminderButton,
  RequestDiscountDialog,
  RequestRefundDialog,
} from "@/components/finance/finance-actions"
import { RecordPaymentDialog } from "@/components/finance/record-payment-dialog"
import {
  approvalTone,
  invoiceTone,
  refundTone,
} from "@/components/finance/shared"
import { batchById, courseById } from "@/lib/mock/academics"
import {
  discounts,
  feePlanById,
  invoiceById,
  invoiceContext,
  invoices,
  paymentsForInvoice,
  refunds,
  nextReceiptNumber,
} from "@/lib/mock/finance"
import { guardianById, studentById } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return invoices.map((i) => ({ id: i.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/finance/invoices/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: invoiceById(id) ? `Invoice ${id}` : "Invoice" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const inv = invoiceById(id)
  if (!inv) notFound()
  const s = studentById(inv.studentId)!
  const guardian = guardianById(s.guardianId)
  const batch = batchById(inv.batchId)
  const course = courseById(batch.courseId)
  const plan = feePlanById(inv.feePlanId)!
  const money = (n: number) => formatMoney(n, inv.currency)
  const paidList = paymentsForInvoice(inv.id)
  const invDiscounts = discounts.filter((d) => d.invoiceId === inv.id)
  const invRefunds = refunds.filter((r) => r.invoiceId === inv.id)
  const ctx = [invoiceContext(inv)]
  const pct = inv.total ? Math.round((inv.paid / inv.total) * 100) : 0

  return (
    <>
      <ProfileHeader
        backHref="/admin/finance/invoices"
        backLabel="Invoices"
        icon={FileText}
        title={inv.id}
        subtitle={`${s.name} · ${s.id}`}
        badges={
          <StatusBadge status={inv.status} tone={invoiceTone[inv.status]} />
        }
        meta={[
          { icon: GraduationCap, label: `${batch.code} · ${course.name}` },
          { icon: CalendarDays, label: `Issued ${formatDate(inv.issued)}` },
          { icon: Tag, label: `${plan.name} · ${plan.currency}` },
        ]}
        actions={
          <>
            <PrintButton targetId="invoice-doc" label="Print invoice" />
            {inv.balance > 0 && (
              <ReminderButton student={s.name} amount={money(inv.balance)} />
            )}
            <RecordPaymentDialog
              receiptNumber={nextReceiptNumber()}
              options={ctx}
              defaultInvoiceId={inv.id}
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card id="invoice-doc" className="gap-0 py-0">
            <CardContent className="grid gap-5 p-5">
              <div className="flex flex-wrap justify-between gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Bill to</p>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-muted-foreground">
                    {s.address}, {s.city}
                  </p>
                  {guardian && (
                    <p className="text-muted-foreground">
                      Guardian: {guardian.name} · {guardian.phone}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Invoice</p>
                  <p className="font-mono font-medium">{inv.id}</p>
                  <p className="text-muted-foreground">
                    {formatDate(inv.issued)}
                  </p>
                </div>
              </div>
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inv.lines.map((l) => (
                    <TableRow key={l.label}>
                      <TableCell>{l.label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(l.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <dl className="ml-auto grid w-full max-w-xs gap-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular-nums">{money(inv.subtotal)}</dd>
                </div>
                {inv.discount > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Discount</dt>
                    <dd className="tabular-nums">−{money(inv.discount)}</dd>
                  </div>
                )}
                {inv.lateFees > 0 && (
                  <div className="flex justify-between text-destructive">
                    <dt>Late fees</dt>
                    <dd className="tabular-nums">+{money(inv.lateFees)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t pt-1.5 font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(inv.total)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="text-success tabular-nums">
                    {money(inv.paid)}
                  </dd>
                </div>
                {inv.refunded > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Refunded</dt>
                    <dd className="tabular-nums">−{money(inv.refunded)}</dd>
                  </div>
                )}
                <div className="flex justify-between font-semibold">
                  <dt>Balance</dt>
                  <dd
                    className={cn(
                      "tabular-nums",
                      inv.balance > 0 && "text-destructive",
                    )}
                  >
                    {money(inv.balance)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <h2 className="font-semibold">Instalments</h2>
              <p className="text-sm text-muted-foreground">
                Late fee {money(plan.lateFee)} after {plan.graceDays} days
                overdue.
              </p>
            </div>
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Instalment</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inv.instalments.map((i) => (
                  <TableRow key={i.seq}>
                    <TableCell className="font-medium">
                      {i.label}
                      {i.remindedOn && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          Reminded {formatDate(i.remindedOn)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDate(i.due)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(i.amount)}
                      {i.lateFee > 0 && (
                        <span className="block text-xs text-destructive">
                          +{money(i.lateFee)} late fee
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {money(i.paid)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={i.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <h2 className="font-semibold">Payments</h2>
            </div>
            {paidList.length ? (
              <ul className="divide-y">
                {paidList.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="leading-tight">
                      <Link
                        href={`/admin/finance/payments/${p.id}`}
                        className="font-mono text-xs font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                      >
                        {p.receipt}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(p.date)} · {p.method} · {p.recordedBy}
                      </p>
                    </div>
                    <span className="font-medium tabular-nums">
                      {money(p.amount)}
                    </span>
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

        <div className="grid content-start gap-6">
          <Card>
            <CardContent>
              <SectionTitle title="Collected" />
              <p className="text-2xl font-semibold tabular-nums">{pct}%</p>
              <Progress value={pct} className="mt-2" />
              <p className="mt-2 text-sm text-muted-foreground">
                {money(inv.paid)} of {money(inv.total)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <SectionTitle
                title="Discounts"
                action={
                  inv.status !== "Cancelled" && (
                    <RequestDiscountDialog
                      options={ctx}
                      defaultInvoiceId={inv.id}
                    />
                  )
                }
              />
              {invDiscounts.length ? (
                <ul className="grid gap-3 text-sm">
                  {invDiscounts.map((d) => (
                    <li key={d.id} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {d.kind} · {d.percent}%
                        </span>
                        <StatusBadge
                          status={d.status}
                          tone={approvalTone[d.status]}
                        />
                      </div>
                      <p className="mt-1 text-muted-foreground">{d.reason}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {money(d.amount)} · asked by {d.requestedBy}
                        {d.decidedBy && ` · decided by ${d.decidedBy}`}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">None.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <SectionTitle
                title="Refunds"
                action={
                  <RequestRefundDialog
                    options={ctx}
                    defaultInvoiceId={inv.id}
                  />
                }
              />
              {invRefunds.length ? (
                <ul className="grid gap-3 text-sm">
                  {invRefunds.map((r) => (
                    <li key={r.id} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium tabular-nums">
                          {money(r.amount)}
                        </span>
                        <StatusBadge
                          status={r.status}
                          tone={refundTone[r.status]}
                        />
                      </div>
                      <p className="mt-1 text-muted-foreground">{r.reason}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {r.id}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">None.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

export default function InvoicePage({
  params,
}: PageProps<"/[tenant]/admin/finance/invoices/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
