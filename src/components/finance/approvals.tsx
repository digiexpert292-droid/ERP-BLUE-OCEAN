"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import {
  RequestDiscountDialog,
  RequestRefundDialog,
  RequestWaiverDialog,
} from "@/components/finance/finance-actions"
import { approvalTone, refundTone } from "@/components/finance/shared"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { decide, markRefundPaid } from "@/server/modules/fees/actions"
import type {
  AdjustableInvoice,
  ApprovalLabel,
  DiscountRow,
  RefundLabel,
  RefundRow,
  WaiverRow,
} from "@/server/modules/fees/adjustments"

type Kind = "discount" | "waiver" | "refund"

/** Class names for the request lists in list and grid view. */
const layoutList: Record<RecordView, string> = {
  list: "divide-y",
  grid: "grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3",
}
const layoutItem: Record<RecordView, string> = {
  list: "grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center",
  grid: "grid content-between gap-3 rounded-xl border p-4",
}
const layoutBody: Record<RecordView, string> = {
  list: "grid gap-2 sm:grid-cols-[220px_1fr] sm:items-start",
  grid: "grid gap-2",
}

function InvoiceLink({ id, number }: { id: string; number: string }) {
  return (
    <Link
      href={`/admin/finance/invoices/${id}`}
      className="font-mono text-xs text-muted-foreground hover:text-ocean-500 dark:hover:text-wave-400"
    >
      {number}
    </Link>
  )
}

function Who({
  row,
}: {
  row: {
    student: string
    studentNo: string
    studentId: string
    invoiceId: string
    invoiceNumber: string
  }
}) {
  return (
    <div>
      <PersonCell
        name={row.student}
        sub={row.studentNo}
        href={`/admin/students/${row.studentId}`}
      />
      <div className="mt-1 pl-11">
        <InvoiceLink id={row.invoiceId} number={row.invoiceNumber} />
      </div>
    </div>
  )
}

/** Approve / reject with a note (required when rejecting); saves through the server. */
function useDecision(kind: Kind) {
  const router = useRouter()
  const [target, setTarget] = useState<{
    id: string
    title: string
    approve: boolean
  } | null>(null)
  const [saving, start] = useTransition()
  const submit = (note: string) =>
    start(async () => {
      if (!target) return
      const result = await decide({
        kind,
        id: target.id,
        approve: target.approve,
        note,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(
        `${kind[0]!.toUpperCase()}${kind.slice(1)} ${result.data.status.toLowerCase()}`,
      )
      setTarget(null)
      router.refresh()
    })
  const dialog = (
    <DecisionDialog
      target={target}
      saving={saving}
      onClose={() => setTarget(null)}
      onDecide={submit}
    />
  )
  return { ask: setTarget, dialog }
}

function DecisionDialog({
  target,
  saving,
  onClose,
  onDecide,
}: {
  target: { title: string; approve: boolean } | null
  saving: boolean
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
            The decision and its note are kept in the audit log.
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
            disabled={!valid || saving}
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

/** Approve / reject buttons, or why the viewer cannot decide. */
function DecideButtons({
  mine,
  canDecide,
  onDecide,
}: {
  mine: boolean
  canDecide: boolean
  onDecide: (approve: boolean) => void
}) {
  if (!canDecide) return null
  if (mine)
    return (
      <p className="text-xs text-muted-foreground">
        Asked by you — another approver decides.
      </p>
    )
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="outline" onClick={() => onDecide(false)}>
        <X /> Reject
      </Button>
      <Button size="sm" onClick={() => onDecide(true)}>
        <Check /> Approve
      </Button>
    </div>
  )
}

function StatusTabs<T extends string>({
  views,
  value,
  onChange,
  count,
}: {
  views: readonly (T | "All")[]
  value: T | "All"
  onChange: (v: T | "All") => void
  count: (v: T | "All") => number
}) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T | "All")}>
      <TabsList>
        {views.map((v) => (
          <TabsTrigger key={v} value={v}>
            {v} ({count(v)})
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

export function DiscountsManager({
  rows,
  invoices,
  canDecide,
}: {
  rows: DiscountRow[]
  invoices: AdjustableInvoice[]
  canDecide: boolean
}) {
  const [view, setView] = useState<ApprovalLabel | "All">("Pending")
  const [layout, setLayout] = useState<RecordView>("list")
  const { ask, dialog } = useDecision("discount")
  const shown = rows.filter((r) => view === "All" || r.status === view)

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <StatusTabs
          views={["Pending", "Approved", "Rejected", "All"] as const}
          value={view}
          onChange={setView}
          count={(v) =>
            v === "All"
              ? rows.length
              : rows.filter((r) => r.status === v).length
          }
        />
        <div className="flex gap-2">
          <ViewToggle view={layout} onChange={setLayout} />
          <RequestDiscountDialog options={invoices} />
        </div>
      </div>
      {shown.length ? (
        <ul className={layoutList[layout]}>
          {shown.map((d) => (
            <li key={d.id} className={layoutItem[layout]}>
              <div className={layoutBody[layout]}>
                <Who row={d} />
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {d.kind}
                      {d.percent !== null && ` · ${d.percent}%`} ·{" "}
                      {formatMoney(d.amount, d.currency)}
                    </span>
                    <StatusBadge
                      status={d.status}
                      tone={approvalTone[d.status]}
                    />
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{d.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Asked by {d.requestedBy} on {formatDate(d.requested)}
                    {d.decidedBy &&
                      ` · ${d.status.toLowerCase()} by ${d.decidedBy}`}
                    {d.decisionNote && ` — “${d.decisionNote}”`}
                  </p>
                </div>
              </div>
              {d.status === "Pending" && (
                <DecideButtons
                  mine={d.mine}
                  canDecide={canDecide}
                  onDecide={(approve) =>
                    ask({
                      id: d.id,
                      approve,
                      title: `${d.kind.toLowerCase()} for ${d.student}`,
                    })
                  }
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No requests here"
            description="New discount requests show up under Pending."
          />
        </div>
      )}
      {dialog}
    </Card>
  )
}

export function WaiversManager({
  rows,
  invoices,
  canDecide,
}: {
  rows: WaiverRow[]
  invoices: AdjustableInvoice[]
  canDecide: boolean
}) {
  const [view, setView] = useState<ApprovalLabel | "All">("Pending")
  const [layout, setLayout] = useState<RecordView>("list")
  const { ask, dialog } = useDecision("waiver")
  const shown = rows.filter((r) => view === "All" || r.status === view)

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <StatusTabs
          views={["Pending", "Approved", "Rejected", "All"] as const}
          value={view}
          onChange={setView}
          count={(v) =>
            v === "All"
              ? rows.length
              : rows.filter((r) => r.status === v).length
          }
        />
        <div className="flex gap-2">
          <ViewToggle view={layout} onChange={setLayout} />
          <RequestWaiverDialog options={invoices} />
        </div>
      </div>
      {shown.length ? (
        <ul className={layoutList[layout]}>
          {shown.map((w) => (
            <li key={w.id} className={layoutItem[layout]}>
              <div className={layoutBody[layout]}>
                <Who row={w} />
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium tabular-nums">
                      {formatMoney(w.amount, w.currency)}
                    </span>
                    <StatusBadge
                      status={w.status}
                      tone={approvalTone[w.status]}
                    />
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{w.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Asked by {w.requestedBy}
                    {w.decidedBy && ` · decided by ${w.decidedBy}`} · now owed{" "}
                    {formatMoney(w.outstanding, w.currency)}
                  </p>
                </div>
              </div>
              {w.status === "Pending" && (
                <DecideButtons
                  mine={w.mine}
                  canDecide={canDecide}
                  onDecide={(approve) =>
                    ask({
                      id: w.id,
                      approve,
                      title: `waiver of ${formatMoney(w.amount, w.currency)}`,
                    })
                  }
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No waivers here"
            description="Waiver requests waiting for a decision show up under Pending."
          />
        </div>
      )}
      {dialog}
    </Card>
  )
}

export function RefundsManager({
  rows,
  invoices,
  canDecide,
  today,
  cashDate,
}: {
  rows: RefundRow[]
  invoices: AdjustableInvoice[]
  canDecide: boolean
  /** Campus date, used as the paid-out date. */
  today: string
  /** The paid-out date for cash: tomorrow once the viewer has closed today. */
  cashDate: string
}) {
  const router = useRouter()
  const [view, setView] = useState<RefundLabel | "All">("Pending")
  const [layout, setLayout] = useState<RecordView>("list")
  const { ask, dialog } = useDecision("refund")
  const [paying, startPaying] = useTransition()
  const shown = rows.filter((r) => view === "All" || r.status === view)

  const markPaid = (r: RefundRow) =>
    startPaying(async () => {
      const method = r.method ?? "Bank transfer"
      const paidOn = method === "Cash" ? cashDate : today
      const result = await markRefundPaid({ refundId: r.id, method, paidOn })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${r.number} marked paid`, {
        description: `${formatMoney(r.amount, r.currency)} to ${r.student}${paidOn > today ? `, dated ${formatDate(paidOn)} because you closed today` : ""}.`,
      })
      router.refresh()
    })

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <StatusTabs
          views={["Pending", "Approved", "Paid", "Rejected", "All"] as const}
          value={view}
          onChange={setView}
          count={(v) =>
            v === "All"
              ? rows.length
              : rows.filter((r) => r.status === v).length
          }
        />
        <div className="flex gap-2">
          <ViewToggle view={layout} onChange={setLayout} />
          <RequestRefundDialog options={invoices} />
        </div>
      </div>
      {shown.length ? (
        <ul className={layoutList[layout]}>
          {shown.map((r) => (
            <li key={r.id} className={layoutItem[layout]}>
              <div className={layoutBody[layout]}>
                <Who row={r} />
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
                    {r.number} · asked by {r.requestedBy} on{" "}
                    {formatDate(r.requested)}
                    {r.decidedBy && ` · decided by ${r.decidedBy}`}
                    {r.paidOn &&
                      ` · paid ${formatDate(r.paidOn)} by ${(r.method ?? "").toLowerCase()}`}
                  </p>
                </div>
              </div>
              {r.status === "Pending" && (
                <DecideButtons
                  mine={r.mine}
                  canDecide={canDecide}
                  onDecide={(approve) =>
                    ask({
                      id: r.id,
                      approve,
                      title: `refund of ${formatMoney(r.amount, r.currency)}`,
                    })
                  }
                />
              )}
              {r.status === "Approved" && canDecide && (
                <Button size="sm" disabled={paying} onClick={() => markPaid(r)}>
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
      {dialog}
    </Card>
  )
}
