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
import { PrintButton } from "@/components/shared/print-button"
import { CancelInvoiceDialog } from "@/components/finance/cancel-invoice-dialog"
import {
  RequestDiscountDialog,
  RequestRefundDialog,
  RequestWaiverDialog,
} from "@/components/finance/finance-actions"
import { RecordPaymentAction } from "@/components/finance/record-payment-action"
import {
  approvalTone,
  invoiceTone,
  refundTone,
} from "@/components/finance/shared"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { adjustableInvoices } from "@/server/modules/fees/adjustments"
import { getInvoice } from "@/server/modules/fees/invoices"

export const metadata: Metadata = { title: "Invoice" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const [inv, canEdit, adjust] = await Promise.all([
    getInvoice(ctx, id),
    canDo(ctx, "fees", "full"),
    adjustableInvoices(ctx, { invoiceId: id }),
  ])
  if (!inv) notFound()
  const s = inv.student
  const money = (n: number) => formatMoney(n, inv.currency)
  const pct = inv.total ? Math.round((inv.paid / inv.total) * 100) : 0

  return (
    <>
      <ProfileHeader
        backHref="/admin/finance"
        backLabel="Finance"
        icon={FileText}
        title={inv.number}
        subtitle={`${s.name} · ${s.studentNo}`}
        badges={
          <StatusBadge status={inv.status} tone={invoiceTone[inv.status]} />
        }
        meta={[
          {
            icon: GraduationCap,
            label: [inv.batch, inv.course].filter(Boolean).join(" · ") || "—",
          },
          { icon: CalendarDays, label: `Issued ${formatDate(inv.issued)}` },
          {
            icon: Tag,
            label: `${inv.plan?.name ?? "No fee plan"} · ${inv.currency}`,
          },
        ]}
        actions={
          <>
            <PrintButton targetId="invoice-doc" label="Print invoice" />
            {inv.balance > 0 && (
              <Suspense fallback={null}>
                <RecordPaymentAction invoiceId={inv.id} />
              </Suspense>
            )}
            {canEdit && inv.status !== "Cancelled" && inv.paid === 0 && (
              <CancelInvoiceDialog invoiceId={inv.id} number={inv.number} />
            )}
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
                  {s.guardian && (
                    <p className="text-muted-foreground">
                      Guardian: {s.guardian.name} · {s.guardian.phone}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Invoice</p>
                  <p className="font-mono font-medium">{inv.number}</p>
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
                {inv.waived > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Waived</dt>
                    <dd className="tabular-nums">−{money(inv.waived)}</dd>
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
                    {money(inv.paid + inv.refunded)}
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
              {inv.notes && (
                <p className="text-sm whitespace-pre-line text-muted-foreground">
                  {inv.notes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 py-0">
            <div className="border-b p-4">
              <h2 className="font-semibold">Instalments</h2>
              {inv.plan && (
                <p className="text-sm text-muted-foreground">
                  Late fee {money(inv.plan.lateFee)} after {inv.plan.graceDays}{" "}
                  days overdue.
                </p>
              )}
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
                      {formatDate(i.dueOn)}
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
            {inv.payments.length ? (
              <ul className="divide-y">
                {inv.payments.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="leading-tight">
                      <Link
                        href={`/admin/finance/payments/${p.id}`}
                        className="font-mono text-xs font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                      >
                        {p.receipt ?? "No receipt"}
                        {p.voided && (
                          <span className="ml-1.5 font-sans text-destructive">
                            Void
                          </span>
                        )}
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
                  adjust.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <RequestDiscountDialog
                        options={adjust}
                        defaultInvoiceId={inv.id}
                      />
                      {inv.balance > 0 && (
                        <RequestWaiverDialog
                          options={adjust}
                          defaultInvoiceId={inv.id}
                        />
                      )}
                    </div>
                  )
                }
              />
              {inv.discounts.length ? (
                <ul className="grid gap-3 text-sm">
                  {inv.discounts.map((d) => (
                    <li key={d.id} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {d.kind}
                          {d.percent !== null && ` · ${d.percent}%`}
                        </span>
                        <StatusBadge
                          status={d.status}
                          tone={
                            approvalTone[d.status as keyof typeof approvalTone]
                          }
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
                  inv.paid > 0 &&
                  adjust.length > 0 && (
                    <RequestRefundDialog
                      options={adjust}
                      defaultInvoiceId={inv.id}
                    />
                  )
                }
              />
              {inv.refunds.length ? (
                <ul className="grid gap-3 text-sm">
                  {inv.refunds.map((r) => (
                    <li key={r.id} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium tabular-nums">
                          {money(r.amount)}
                        </span>
                        <StatusBadge
                          status={r.status}
                          tone={refundTone[r.status as keyof typeof refundTone]}
                        />
                      </div>
                      <p className="mt-1 text-muted-foreground">{r.reason}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {r.number}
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
