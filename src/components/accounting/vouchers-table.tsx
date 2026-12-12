"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { Eye, Plus, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PrintButton } from "@/components/shared/print-button"
import { StatusBadge } from "@/components/shared/status-badge"
import { Amount, sourceTone } from "@/components/accounting/shared"
import {
  VoucherEditor,
  type CentreOption,
} from "@/components/accounting/voucher-editor"
import { VoucherPrint } from "@/components/accounting/voucher-print"
import {
  voucherKinds,
  type Account,
  type EntrySource,
  type JournalEntry,
} from "@/lib/accounting-rules"
import { formatDate } from "@/lib/time"
import {
  postVoucher,
  reverseVoucher,
} from "@/server/modules/accounting/actions"
import type { EntryView } from "@/server/modules/accounting/journal"

type VoucherRow = EntryView & {
  month: string
  sourceLabel: EntrySource
  total: number
}

const toRow = (e: EntryView): VoucherRow => ({
  ...e,
  month: e.date.slice(0, 7),
  sourceLabel: e.source ?? "Manual",
  total: e.lines.reduce((n, l) => n + l.debit, 0),
})

const sources: EntrySource[] = [
  "Manual",
  "Fees",
  "Expenses",
  "Payroll",
  "Bills",
  "Depreciation",
  "Year close",
]

/** All vouchers, newest first. Auto-posted ones are read-only and can be reversed. */
export function VouchersTable({
  entries,
  accounts,
  costCentres,
  closedUpTo,
  today,
  canEdit,
}: {
  entries: EntryView[]
  /** Active accounts a new voucher can post to. */
  accounts: Account[]
  costCentres: CentreOption[]
  closedUpTo: string
  today: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const rows = entries
    .map(toRow)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.number.localeCompare(a.number),
    )
  const [viewing, setViewing] = useState<VoucherRow | null>(null)
  const [editing, setEditing] = useState(false)
  const [reason, setReason] = useState("")
  const months = [...new Set(rows.map((r) => r.month))].sort().reverse()

  const post = (e: JournalEntry) =>
    start(async () => {
      const result = await postVoucher({
        kind: e.kind,
        date: e.date,
        narration: e.narration,
        lines: e.lines,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${result.data.number} posted`)
      setEditing(false)
      router.refresh()
    })

  const reverse = (row: VoucherRow) =>
    start(async () => {
      const result = await reverseVoucher({
        entryId: row.id,
        date: today,
        reason,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`${result.data.number} posted`, {
        description: `Cancels ${row.number}.`,
      })
      setViewing(null)
      setReason("")
      router.refresh()
    })

  const columns: ColumnDef<VoucherRow>[] = [
    {
      accessorKey: "date",
      header: ({ column }) => <SortableHeader column={column} title="Date" />,
      meta: { label: "Date" },
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">
          {formatDate(getValue<string>())}
        </span>
      ),
    },
    {
      accessorKey: "number",
      header: "Voucher",
      cell: ({ row }) => (
        <div className="leading-tight">
          <p className="font-mono text-xs font-medium">{row.original.number}</p>
          <p className="max-w-80 truncate text-xs text-muted-foreground">
            {row.original.narration}
          </p>
        </div>
      ),
    },
    { accessorKey: "narration", header: "Narration" },
    { accessorKey: "kind", header: "Type", filterFn: "equalsString" },
    {
      accessorKey: "sourceLabel",
      header: "Source",
      meta: { label: "Source" },
      filterFn: "equalsString",
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.sourceLabel}
          tone={sourceTone[row.original.sourceLabel]}
        />
      ),
    },
    { accessorKey: "month", header: "Month", filterFn: "equalsString" },
    {
      accessorKey: "total",
      header: ({ column }) => <SortableHeader column={column} title="Amount" />,
      meta: { label: "Amount" },
      cell: ({ getValue }) => <Amount value={getValue<number>()} strong />,
    },
    {
      id: "open",
      header: "",
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setViewing(row.original)}
        >
          <Eye /> View
        </Button>
      ),
    },
  ]

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        {canEdit && (
          <div className="mb-3 flex justify-end">
            <Button
              disabled={!accounts.length}
              onClick={() => setEditing(true)}
            >
              <Plus /> New voucher
            </Button>
          </div>
        )}
        <DataTable
          columns={columns}
          data={rows}
          searchPlaceholder="Search voucher number or narration…"
          exportFileName="vouchers"
          columnVisibility={{ narration: false, month: false }}
          filters={[
            {
              columnId: "kind",
              title: "Types",
              options: voucherKinds.map((k) => k.kind),
            },
            { columnId: "sourceLabel", title: "Sources", options: sources },
            { columnId: "month", title: "Months", options: months },
          ]}
        />
      </CardContent>

      <Sheet open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <SheetContent className="w-full gap-0 sm:max-w-2xl">
          {viewing && (
            <>
              <SheetHeader className="border-b">
                <SheetTitle>{viewing.number}</SheetTitle>
                <SheetDescription>
                  {viewing.sourceLabel === "Manual"
                    ? "Entered by hand."
                    : `Posted automatically from ${viewing.sourceLabel}.`}{" "}
                  Vouchers are never edited — a mistake is cancelled with a
                  reversal.
                  {viewing.reversedBy && ` Reversed by ${viewing.reversedBy}.`}
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-4">
                <VoucherPrint
                  id="voucher-print"
                  entry={viewing}
                  accounts={accounts}
                />
              </div>
              <SheetFooter className="flex-row flex-wrap justify-end border-t">
                {canEdit &&
                  viewing.sourceLabel !== "Year close" &&
                  !viewing.reversedBy && (
                    <>
                      <Input
                        aria-label="Reason for the reversal"
                        placeholder="Reason for the reversal"
                        className="w-56"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                      <Button
                        variant="outline"
                        disabled={reason.trim().length < 3 || saving}
                        onClick={() => reverse(viewing)}
                      >
                        <Undo2 /> Reverse
                      </Button>
                    </>
                  )}
                <PrintButton targetId="voucher-print" />
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent className="w-full gap-0 sm:max-w-xl">
          {editing && (
            <VoucherEditor
              accounts={accounts}
              costCentres={costCentres}
              closedUpTo={closedUpTo}
              today={today}
              saving={saving}
              onCancel={() => setEditing(false)}
              onPost={post}
            />
          )}
        </SheetContent>
      </Sheet>
    </Card>
  )
}
