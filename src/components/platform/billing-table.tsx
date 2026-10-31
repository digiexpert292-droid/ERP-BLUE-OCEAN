"use client"

import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Ban, BellRing, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"

export type BillingRow = {
  id: string
  slug: string
  institute: string
  month: string
  monthLabel: string
  amount: number
  status: "Paid" | "Due" | "Overdue" | "Void"
  paidOn?: string
}

/** Every platform invoice, with mark paid / remind / void (demo actions). */
export function BillingTable({ rows: initial }: { rows: BillingRow[] }) {
  const [rows, setRows] = useState(initial)
  const [voiding, setVoiding] = useState<BillingRow | null>(null)

  const setStatus = (id: string, patch: Partial<BillingRow>) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  const columns = useMemo<ColumnDef<BillingRow>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Invoice",
        cell: ({ getValue }) => (
          <span className="font-mono text-xs">{getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "institute",
        header: ({ column }) => (
          <SortableHeader column={column} title="Institute" />
        ),
        meta: { label: "Institute" },
        filterFn: "equalsString",
        cell: ({ row }) => (
          <PersonCell
            name={row.original.institute}
            href={`/platform/institutes/${row.original.slug}`}
          />
        ),
      },
      {
        accessorKey: "monthLabel",
        header: "Month",
        filterFn: "equalsString",
      },
      {
        accessorKey: "amount",
        header: ({ column }) => (
          <SortableHeader column={column} title="Amount" />
        ),
        meta: { label: "Amount" },
        cell: ({ getValue }) => (
          <span className="tabular-nums">
            {formatMoney(getValue<number>())}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        filterFn: "equalsString",
        cell: ({ row }) => (
          <div className="leading-tight">
            <StatusBadge
              status={row.original.status}
              tone={row.original.status === "Void" ? "neutral" : undefined}
            />
            {row.original.paidOn && (
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDate(row.original.paidOn)}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const r = row.original
          if (r.status === "Paid" || r.status === "Void") return null
          return (
            <div className="flex justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatus(r.id, { status: "Paid", paidOn: TODAY })
                  toast.success(`${r.id} marked paid`, {
                    description: `${formatMoney(r.amount)} from ${r.institute}. (Demo)`,
                  })
                }}
              >
                <CheckCircle2 /> Mark paid
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  toast.success(`Reminder sent to ${r.institute}`, {
                    description: `${r.id} · ${formatMoney(r.amount)}. (Demo)`,
                  })
                }
              >
                <BellRing /> Remind
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => setVoiding(r)}
              >
                <Ban /> Void
              </Button>
            </div>
          )
        },
      },
    ],
    [],
  )

  const uniq = (key: "institute" | "monthLabel" | "status") => [
    ...new Set(rows.map((r) => r[key])),
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search invoices…"
        exportFileName="platform-invoices"
        filters={[
          { columnId: "status", title: "Status", options: uniq("status") },
          {
            columnId: "institute",
            title: "Institute",
            options: uniq("institute").sort(),
          },
          {
            columnId: "monthLabel",
            title: "Month",
            options: uniq("monthLabel"),
          },
        ]}
      />
      <Dialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Void {voiding?.id}?</DialogTitle>
            <DialogDescription>
              The institute no longer owes{" "}
              {voiding && formatMoney(voiding.amount)} for {voiding?.monthLabel}
              . This cannot be undone; raise a new invoice if needed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoiding(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (voiding) {
                  setStatus(voiding.id, { status: "Void" })
                  toast.success(`${voiding.id} voided`, {
                    description: "Saved in the audit log. (Demo)",
                  })
                }
                setVoiding(null)
              }}
            >
              Void invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
