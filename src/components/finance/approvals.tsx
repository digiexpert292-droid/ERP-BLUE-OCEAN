"use client"

import { useState } from "react"
import Link from "next/link"
import { Banknote, Check, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  RequestDiscountDialog,
  RequestRefundDialog,
} from "@/components/finance/finance-actions"
import type { PayableInvoice } from "@/components/finance/record-payment-dialog"
import { approvalTone, refundTone } from "@/components/finance/shared"
import type {
  ApprovalStatus,
  Discount,
  Refund,
  RefundStatus,
} from "@/lib/mock/finance"
import { formatMoney } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"

const ME = "Ayesha Khan"

type Named = { student: string }

function InvoiceLink({ id }: { id: string }) {
  return (
    <Link
      href={`/admin/finance/invoices/${id}`}
      className="font-mono text-xs text-muted-foreground hover:text-ocean-500 dark:hover:text-wave-400"
    >
      {id}
    </Link>
  )
}

/** Approve / reject with an optional note (required when rejecting). */
function DecisionDialog({
  target,
  onClose,
  onDecide,
}: {
  target: { title: string; approve: boolean } | null
  onClose: () => void
  onDecide: (note: string) => void
}) {
  const [note, setNote] = useState("")
  const valid = target?.approve || note.trim().length >= 5
  return (
    <Dialog
      open={!!target}
      onOpenChange={(o) => {
        if (!o) {
          onClose()
          setNote("")
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {target?.approve ? "Approve" : "Reject"} {target?.title}
          </DialogTitle>
          <DialogDescription>
            The requester is notified and the decision is kept in the audit log.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="decision-note">
            Note {target?.approve ? "(optional)" : "(required)"}
          </FieldLabel>
          <Textarea
            id="decision-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={target?.approve ? "default" : "destructive"}
            disabled={!valid}
            onClick={() => {
              onDecide(note.trim())
              setNote("")
            }}
          >
            {target?.approve ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DiscountsManager({
  initial,
  invoices,
}: {
  initial: (Discount & Named)[]
  invoices: PayableInvoice[]
}) {
  const [rows, setRows] = useState(initial)
  const [view, setView] = useState<ApprovalStatus | "All">("Pending")
  const [target, setTarget] = useState<{ id: string; approve: boolean } | null>(
    null,
  )
  const shown = rows.filter((r) => view === "All" || r.status === view)
  const picked = rows.find((r) => r.id === target?.id)

  function decide(note: string) {
    if (!target || !picked) return
    const status: ApprovalStatus = target.approve ? "Approved" : "Rejected"
    setRows((list) =>
      list.map((r) =>
        r.id === target.id
          ? { ...r, status, decidedBy: ME, decisionNote: note || undefined }
          : r,
      ),
    )
    toast.success(`Discount ${status.toLowerCase()}`, {
      description: target.approve
        ? `${picked.invoiceId} reduced by ${formatMoney(picked.amount, picked.currency)}; instalments recalculated. (Demo)`
        : `${picked.requestedBy} has been told why. (Demo)`,
    })
    setTarget(null)
  }

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            {(["Pending", "Approved", "Rejected", "All"] as const).map((v) => (
              <TabsTrigger key={v} value={v}>
                {v} (
                {v === "All"
                  ? rows.length
                  : rows.filter((r) => r.status === v).length}
                )
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <RequestDiscountDialog
          options={invoices}
          onRequested={(r) => {
            const inv = invoices.find((o) => o.invoice.id === r.invoiceId)!
            setRows((list) => [
              {
                id: `DSC-${301 + list.length}`,
                invoiceId: r.invoiceId,
                studentId: inv.invoice.studentId,
                student: inv.student,
                kind: r.kind,
                percent: r.percent,
                amount: r.amount,
                currency: inv.invoice.currency,
                reason: r.reason,
                requestedBy: ME,
                requested: TODAY,
                status: "Pending",
              },
              ...list,
            ])
            setView("Pending")
          }}
        />
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((d) => (
            <li
              key={d.id}
              className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="grid gap-2 sm:grid-cols-[220px_1fr] sm:items-start">
                <div>
                  <PersonCell
                    name={d.student}
                    sub={d.studentId}
                    href={`/admin/students/${d.studentId}`}
                  />
                  <div className="mt-1 pl-11">
                    <InvoiceLink id={d.invoiceId} />
                  </div>
                </div>
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {d.kind} · {d.percent}% ·{" "}
                      {formatMoney(d.amount, d.currency)}
                    </span>
                    <StatusBadge
                      status={d.status}
                      tone={approvalTone[d.status]}
                    />
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{d.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {d.id} · asked by {d.requestedBy} on{" "}
                    {formatDate(d.requested)}
                    {d.decidedBy &&
                      ` · ${d.status.toLowerCase()} by ${d.decidedBy}`}
                    {d.decisionNote && ` — “${d.decisionNote}”`}
                  </p>
                </div>
              </div>
              {d.status === "Pending" && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTarget({ id: d.id, approve: false })}
                  >
                    <X /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setTarget({ id: d.id, approve: true })}
                  >
                    <Check /> Approve
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No requests here"
            description="New discount requests from Accounts or the front desk show up under Pending."
          />
        </div>
      )}
      <DecisionDialog
        target={
          target && picked
            ? {
                title: `${picked.kind.toLowerCase()} for ${picked.student}`,
                approve: target.approve,
              }
            : null
        }
        onClose={() => setTarget(null)}
        onDecide={decide}
      />
    </Card>
  )
}

export function RefundsManager({
  initial,
  invoices,
}: {
  initial: (Refund & Named)[]
  invoices: PayableInvoice[]
}) {
  const [rows, setRows] = useState(initial)
  const [view, setView] = useState<RefundStatus | "All">("Pending")
  const [target, setTarget] = useState<{ id: string; approve: boolean } | null>(
    null,
  )
  const shown = rows.filter((r) => view === "All" || r.status === view)
  const picked = rows.find((r) => r.id === target?.id)

  function decide() {
    if (!target || !picked) return
    const status: RefundStatus = target.approve ? "Approved" : "Rejected"
    setRows((list) =>
      list.map((r) =>
        r.id === target.id ? { ...r, status, decidedBy: ME } : r,
      ),
    )
    toast.success(`Refund ${status.toLowerCase()}`, {
      description: target.approve
        ? "Accounts can now pay it out and mark it paid. (Demo)"
        : `${picked.requestedBy} has been told why. (Demo)`,
    })
    setTarget(null)
  }

  function markPaid(r: Refund & Named) {
    setRows((list) =>
      list.map((x) =>
        x.id === r.id ? { ...x, status: "Paid", paidOn: TODAY } : x,
      ),
    )
    toast.success(`${r.id} marked paid`, {
      description: `${formatMoney(r.amount, r.currency)} to ${r.student} by ${(r.method ?? "Bank transfer").toLowerCase()}. Shown as an outflow in finance reports. (Demo)`,
    })
  }

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            {(["Pending", "Approved", "Paid", "Rejected", "All"] as const).map(
              (v) => (
                <TabsTrigger key={v} value={v}>
                  {v} (
                  {v === "All"
                    ? rows.length
                    : rows.filter((r) => r.status === v).length}
                  )
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </Tabs>
        <RequestRefundDialog
          options={invoices}
          onRequested={(r) => {
            const inv = invoices.find((o) => o.invoice.id === r.invoiceId)!
            setRows((list) => [
              {
                id: `RFD-${51 + list.length}`,
                invoiceId: r.invoiceId,
                studentId: inv.invoice.studentId,
                student: inv.student,
                amount: r.amount,
                currency: inv.invoice.currency,
                reason: r.reason,
                method: r.method,
                requestedBy: ME,
                requested: TODAY,
                status: "Pending",
              },
              ...list,
            ])
            setView("Pending")
          }}
        />
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((r) => (
            <li
              key={r.id}
              className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="grid gap-2 sm:grid-cols-[220px_1fr] sm:items-start">
                <div>
                  <PersonCell
                    name={r.student}
                    sub={r.studentId}
                    href={`/admin/students/${r.studentId}`}
                  />
                  <div className="mt-1 pl-11">
                    <InvoiceLink id={r.invoiceId} />
                  </div>
                </div>
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium tabular-nums">
                      {formatMoney(r.amount, r.currency)}
                    </span>
                    <StatusBadge
                      status={r.status}
                      tone={refundTone[r.status]}
                    />
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{r.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.id} · asked by {r.requestedBy} on{" "}
                    {formatDate(r.requested)}
                    {r.decidedBy && ` · decided by ${r.decidedBy}`}
                    {r.paidOn &&
                      ` · paid ${formatDate(r.paidOn)} by ${(r.method ?? "").toLowerCase()}`}
                  </p>
                </div>
              </div>
              {r.status === "Pending" && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTarget({ id: r.id, approve: false })}
                  >
                    <X /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setTarget({ id: r.id, approve: true })}
                  >
                    <Check /> Approve
                  </Button>
                </div>
              )}
              {r.status === "Approved" && (
                <Button size="sm" onClick={() => markPaid(r)}>
                  <Banknote /> Mark paid
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No refunds here"
            description="Refund requests waiting for a decision show up under Pending."
          />
        </div>
      )}
      <DecisionDialog
        target={
          target && picked
            ? {
                title: `refund of ${formatMoney(picked.amount, picked.currency)}`,
                approve: target.approve,
              }
            : null
        }
        onClose={() => setTarget(null)}
        onDecide={decide}
      />
    </Card>
  )
}
