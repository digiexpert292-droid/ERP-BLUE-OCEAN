"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCheck, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { parseCsv } from "@/lib/csv"
import {
  bankRowsFrom,
  reconcile,
  type BankRow,
  type ReconcileStatus,
} from "@/lib/fees-rules"
import { formatMoney } from "@/lib/format"
import { reconcileBankFile } from "@/server/modules/fees/actions"

const tones: Record<ReconcileStatus, StatusTone> = {
  Matched: "success",
  "Amount differs": "warning",
  Duplicate: "danger",
  Unmatched: "neutral",
}
const order: ReconcileStatus[] = [
  "Matched",
  "Amount differs",
  "Duplicate",
  "Unmatched",
]

/**
 * Match a bank statement to unpaid challans. The file is read in the browser
 * for a preview; "Mark matched as paid" sends the rows to the server, which
 * matches them again and records a payment for each exact match.
 */
export function Reconciliation({
  open,
  canEdit,
}: {
  /** Unpaid challans: reference and what the bank should have collected. */
  open: { ref: string; payable: number; studentName: string }[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [rows, setRows] = useState<BankRow[]>([])
  const [fileName, setFileName] = useState<string | null>(null)
  const [paid, setPaid] = useState<Record<string, string>>({})
  const [saving, startSaving] = useTransition()
  const names = useMemo(
    () => new Map(open.map((o) => [o.ref, o.studentName])),
    [open],
  )
  const results = useMemo(() => reconcile(rows, open), [rows, open])
  const count = (s: ReconcileStatus) =>
    results.filter((r) => r.status === s).length
  const matched = results.filter((r) => r.status === "Matched" && !paid[r.ref!])

  const load = (text: string, name: string) => {
    const parsed = bankRowsFrom(parseCsv(text))
    setRows(parsed)
    setFileName(name)
    setPaid({})
    toast.success(`${parsed.length} rows read from ${name}`, {
      description: "Read in your browser — nothing is saved until you confirm.",
    })
  }

  const confirm = () =>
    startSaving(async () => {
      const result = await reconcileBankFile({ rows })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setPaid(
        Object.fromEntries(
          result.data.results.flatMap((r) =>
            r.challan && r.receipt ? [[r.challan, r.receipt]] : [],
          ),
        ),
      )
      toast.success(
        `${result.data.paid} challan${result.data.paid === 1 ? "" : "s"} marked paid`,
        { description: "Each has a bank-transfer payment and a receipt." },
      )
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-muted">
          <Upload className="size-4" /> Choose bank file (CSV)
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void file.text().then((t) => load(t, file.name))
            }}
          />
        </label>
        <span className="text-sm text-muted-foreground">
          {fileName ??
            "Columns: date (YYYY-MM-DD), reference (challan number), amount"}
        </span>
        {canEdit && (
          <Button
            className="ms-auto"
            disabled={!matched.length || saving}
            onClick={confirm}
          >
            <CheckCheck /> Mark matched as paid ({matched.length})
          </Button>
        )}
      </div>

      {rows.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {order.map((s) => (
              <StatCard
                key={s}
                label={s}
                value={String(count(s))}
                icon={CheckCheck}
                tone={
                  s === "Matched"
                    ? "success"
                    : s === "Unmatched"
                      ? "navy"
                      : "warning"
                }
              />
            ))}
          </div>
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-end">Amount</TableHead>
                  <TableHead>Challan</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.row.date}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.row.reference}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {formatMoney(r.row.amount)}
                    </TableCell>
                    <TableCell>
                      {r.ref ? `${r.ref} · ${names.get(r.ref)}` : "—"}
                    </TableCell>
                    <TableCell>
                      {r.ref && paid[r.ref] ? (
                        <StatusBadge
                          status={`Paid · ${paid[r.ref]}`}
                          tone="success"
                        />
                      ) : (
                        <StatusBadge status={r.status} tone={tones[r.status]} />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  )
}
