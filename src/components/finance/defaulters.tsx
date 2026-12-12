"use client"

import { useMemo, useState } from "react"
import { Download, Info } from "lucide-react"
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
import { EmptyState } from "@/components/shared/empty-state"
import { InputField } from "@/components/shared/choice-field"
import { PersonCell } from "@/components/shared/person-cell"
import { downloadCsvRows } from "@/lib/excel"
import { toPkr } from "@/lib/finance-rules"
import { isDefaulter, type DefaulterRule } from "@/lib/fees-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import type { DueRow } from "@/server/modules/fees/dues"

const digits = (v: string) => Number(v.replace(/\D/g, ""))

/** Students behind on fees under an adjustable rule (starts from the institute's). */
export function Defaulters({
  dues,
  today,
  initialRule,
}: {
  /** Overdue instalments. */
  dues: DueRow[]
  today: string
  initialRule: DefaulterRule
}) {
  const [rule, setRule] = useState(initialRule)
  const rows = useMemo(
    () =>
      dues.filter((d) =>
        isDefaulter({ dueOn: d.due, outstanding: d.outstanding }, today, rule),
      ),
    [dues, today, rule],
  )
  const total = rows.reduce((n, r) => n + toPkr(r.outstanding, r.currency), 0)
  const students = new Set(rows.map((r) => r.studentId)).size

  const exportCsv = () =>
    downloadCsvRows(
      "defaulters",
      rows.map((r) => ({
        Student: r.student,
        "Student ID": r.studentNo,
        Batch: r.batch,
        Phone: r.phone,
        Invoice: r.invoiceNumber,
        Instalment: r.label,
        Due: r.due,
        "Days overdue": r.daysOverdue,
        Currency: r.currency,
        Outstanding: r.outstanding,
      })),
    )

  return (
    <div className="grid gap-4">
      <Card className="flex-row flex-wrap items-end gap-4 p-4">
        <div className="w-40">
          <InputField
            id="def-days"
            label="Days overdue (at least)"
            inputMode="numeric"
            value={String(rule.minDaysOverdue)}
            onChange={(v) => setRule({ ...rule, minDaysOverdue: digits(v) })}
          />
        </div>
        <div className="w-40">
          <InputField
            id="def-min"
            label="Amount (at least)"
            inputMode="numeric"
            value={String(rule.minAmount)}
            onChange={(v) => setRule({ ...rule, minAmount: digits(v) })}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {students} student{students === 1 ? "" : "s"} · {formatMoney(total)}{" "}
          outstanding
        </p>
        <div className="ms-auto">
          <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
            <Download /> CSV
          </Button>
        </div>
        <p className="flex w-full items-center gap-2 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0" />
          SMS reminders to parents start once messaging is set up; use the CSV
          and phone numbers until then.
        </p>
      </Card>
      <Card className="gap-0 py-0">
        {rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Instalment</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-end">Days late</TableHead>
                <TableHead className="text-end">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>
                    <PersonCell
                      name={r.student}
                      sub={`${r.studentNo} · ${r.batch}`}
                      href={`/admin/students/${r.studentId}`}
                    />
                  </TableCell>
                  <TableCell>
                    <p>{r.label}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {r.invoiceNumber}
                    </p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{r.phone}</TableCell>
                  <TableCell>
                    {formatDate(r.due, { day: "numeric", month: "short" })}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {r.daysOverdue}
                  </TableCell>
                  <TableCell className="text-end font-medium tabular-nums">
                    {formatMoney(r.outstanding, r.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="p-4">
            <EmptyState
              title="No defaulters"
              description="Nobody is behind on fees under this rule."
            />
          </div>
        )}
      </Card>
    </div>
  )
}
