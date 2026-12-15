"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { FilePlus2, MoreHorizontal, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { FormDialog } from "@/components/shared/form-dialog"
import { PersonCell } from "@/components/shared/person-cell"
import { PrintButton } from "@/components/shared/print-button"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import {
  ChallanPrint,
  type BankDetails,
} from "@/components/finance/challan-print"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import type { ActionResult } from "@/server/actions/define-action"
import {
  cancelChallan,
  issueChallan,
  markChallanPaid,
} from "@/server/modules/fees/actions"
import type {
  ChallanCandidate,
  ChallanRow,
  ChallanStatusLabel,
} from "@/server/modules/fees/challans"

const tones: Record<ChallanStatusLabel, StatusTone> = {
  Unpaid: "warning",
  Paid: "success",
  Expired: "danger",
  Cancelled: "neutral",
}
const statuses: ChallanStatusLabel[] = [
  "Unpaid",
  "Paid",
  "Expired",
  "Cancelled",
]
const ALL = "All batches"

/** Bank challans: issue for an instalment, print (3 copies), mark paid, cancel. */
export function ChallansTable({
  rows,
  candidates,
  bank,
  today,
  canEdit,
}: {
  rows: ChallanRow[]
  /** Instalments that can get a challan now. */
  candidates: ChallanCandidate[]
  /** Missing when the institute has not entered its bank details. */
  bank?: BankDetails
  today: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [printing, setPrinting] = useState<ChallanRow[] | null>(null)
  const [paying, setPaying] = useState<ChallanRow | null>(null)
  const [bankRef, setBankRef] = useState("")
  const [paidOn, setPaidOn] = useState(today)
  const [issuing, setIssuing] = useState(false)
  const key = (c: ChallanCandidate) => `${c.invoiceId}:${c.instalmentSeq}`
  const [pick, setPick] = useState(candidates[0] ? key(candidates[0]) : "")
  const batches = [...new Set(rows.map((r) => r.classLabel))].sort()
  const [printBatch, setPrintBatch] = useState(ALL)

  const run = <T,>(
    call: () => Promise<ActionResult<T>>,
    done: (data: T) => void,
  ) =>
    start(async () => {
      const result = await call()
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      done(result.data)
      router.refresh()
    })

  const issue = () => {
    const c = candidates.find((x) => key(x) === pick)
    if (!c) return
    run(
      () =>
        issueChallan({
          invoiceId: c.invoiceId,
          instalmentSeq: c.instalmentSeq,
        }),
      (r) => {
        toast.success(`Challan ${r.number} issued`)
        setIssuing(false)
      },
    )
  }

  const markPaid = () => {
    if (!paying) return
    run(
      () =>
        markChallanPaid({
          challanId: paying.id,
          paidOn,
          bankRef,
        }),
      (r) => {
        toast.success(`${r.number} marked paid`, {
          description: `Receipt ${r.receipt} created.`,
        })
        setPaying(null)
        setBankRef("")
        setPaidOn(today)
      },
    )
  }

  const columns: ColumnDef<ChallanRow>[] = [
    {
      accessorKey: "number",
      header: "Challan",
      cell: ({ getValue }) => (
        <span className="font-mono text-xs">{getValue<string>()}</span>
      ),
    },
    {
      accessorKey: "studentName",
      header: ({ column }) => (
        <SortableHeader column={column} title="Student" />
      ),
      meta: { label: "Student" },
      cell: ({ row }) => (
        <PersonCell
          name={row.original.studentName}
          sub={row.original.studentNo}
          href={`/admin/students/${row.original.studentId}`}
        />
      ),
    },
    {
      accessorKey: "classLabel",
      header: "Batch",
      filterFn: "equalsString",
      meta: { label: "Batch" },
    },
    {
      accessorKey: "period",
      header: "For",
      cell: ({ row }) => (
        <div className="leading-tight">
          <p>{row.original.period}</p>
          {row.original.invoiceId && (
            <Link
              href={`/admin/finance/invoices/${row.original.invoiceId}`}
              className="font-mono text-xs text-muted-foreground hover:text-ocean-500 dark:hover:text-wave-400"
            >
              {row.original.invoiceNumber}
            </Link>
          )}
        </div>
      ),
    },
    {
      accessorKey: "amount",
      header: ({ column }) => <SortableHeader column={column} title="Amount" />,
      meta: { label: "Amount" },
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatMoney(row.original.amount, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "dueOn",
      header: "Due",
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.paidOn
            ? `Paid ${formatDate(row.original.paidOn)}`
            : `${formatDate(row.original.dueOn)} · valid to ${formatDate(row.original.validUntil)}`}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => {
        const s = getValue<ChallanStatusLabel>()
        return <StatusBadge status={s} tone={tones[s]} />
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const c = row.original
        const open = c.status === "Unpaid"
        return (
          <div className="flex justify-end gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Print ${c.number}`}
              disabled={!bank || !open}
              onClick={() => setPrinting([c])}
            >
              <Printer />
            </Button>
            {canEdit && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`More for ${c.number}`}
                    />
                  }
                >
                  <MoreHorizontal />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={!open}
                      onClick={() => setPaying(c)}
                    >
                      Mark paid
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled>
                      Send payment link (coming soon)
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={!open || busy}
                      onClick={() =>
                        run(
                          () => cancelChallan({ challanId: c.id }),
                          (r) => toast.success(`${r.number} cancelled`),
                        )
                      }
                    >
                      Cancel challan
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )
      },
    },
  ]

  const unpaid = rows.filter(
    (r) =>
      r.status === "Unpaid" &&
      (printBatch === ALL || r.classLabel === printBatch),
  )

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-44">
          <ChoiceField
            id="print-batch"
            label="Print unpaid for"
            value={printBatch}
            options={[ALL, ...batches]}
            onChange={setPrintBatch}
          />
        </div>
        <Button
          variant="outline"
          disabled={!bank || !unpaid.length}
          onClick={() => setPrinting(unpaid)}
        >
          <Printer /> Print unpaid ({unpaid.length})
        </Button>
        {canEdit && (
          <Button
            className="ms-auto"
            disabled={!candidates.length}
            onClick={() => setIssuing(true)}
          >
            <FilePlus2 /> Issue challan
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search student or challan…"
        filters={[
          { columnId: "classLabel", title: "Batches", options: batches },
          { columnId: "status", title: "Statuses", options: statuses },
        ]}
        exportFileName="challans"
      />

      <Dialog
        open={printing !== null}
        onOpenChange={(o) => !o && setPrinting(null)}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {printing?.length === 1
                ? `Challan ${printing[0]!.number}`
                : `${printing?.length ?? 0} challans`}
            </DialogTitle>
            <DialogDescription>
              Print on A4, landscape. Each challan has a bank, institute and
              student copy.
            </DialogDescription>
          </DialogHeader>
          <div id="challans-print" className="grid gap-6">
            {bank &&
              printing?.map((c) => (
                <ChallanPrint key={c.id} challan={c} bank={bank} />
              ))}
          </div>
          <DialogFooter>
            <PrintButton targetId="challans-print" />
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FormDialog
        open={paying !== null}
        onOpenChange={(o) => !o && setPaying(null)}
        title={`Mark ${paying?.number ?? ""} paid`}
        description={`${paying ? formatMoney(paying.amount, paying.currency) : ""} is recorded as a bank transfer with a receipt. Use the reference on the bank's stamp or deposit slip.`}
        saveLabel={busy ? "Saving…" : "Mark paid"}
        onSave={markPaid}
      >
        <InputField
          id="bank-ref"
          label="Bank reference"
          value={bankRef}
          onChange={setBankRef}
        />
        <InputField
          id="paid-on"
          label="Paid on"
          type="date"
          max={today}
          value={paidOn}
          onChange={setPaidOn}
        />
      </FormDialog>

      <FormDialog
        open={issuing}
        onOpenChange={setIssuing}
        title="Issue challan"
        description="A bank voucher for what is owed on one instalment, valid for the fee plan's grace days."
        saveLabel={busy ? "Issuing…" : "Issue"}
        onSave={issue}
      >
        <ChoiceField
          id="issue-for"
          label="Instalment"
          value={pick}
          options={candidates.map((c) => ({ value: key(c), label: c.label }))}
          onChange={setPick}
        />
      </FormDialog>
    </>
  )
}
