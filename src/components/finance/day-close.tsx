"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { InputField } from "@/components/shared/choice-field"
import { SectionTitle } from "@/components/shared/info-list"
import { PrintButton } from "@/components/shared/print-button"
import { Letterhead } from "@/components/exams/letterhead"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { closeDay } from "@/server/modules/fees/actions"
import type { DayCloseRow, DaySummary } from "@/server/modules/fees/day-close"

/** The signed-in cashier's end of day: receipts, totals by method, cash counted, then a locked report. */
export function DayClose({
  summary,
  closes,
  cashier,
  today,
}: {
  summary: DaySummary
  /** Every cashier's closed days, for checking. */
  closes: DayCloseRow[]
  cashier: string
  today: string
}) {
  const router = useRouter()
  const [counted, setCounted] = useState("")
  const [note, setNote] = useState("")
  const [touched, setTouched] = useState(false)
  const [saving, startSaving] = useTransition()
  const { totals, closed } = summary
  const countedCash = Number(counted)
  const variance = countedCash - totals.expectedCash
  const countError = counted === "" ? "Count the cash and enter it" : null
  const noteError =
    counted !== "" && variance !== 0 && !note.trim()
      ? "Explain the difference before closing"
      : null

  const close = () => {
    setTouched(true)
    if (countError || noteError) return
    startSaving(async () => {
      const result = await closeDay({
        date: summary.date,
        countedCash,
        note,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Day closed for ${formatDate(summary.date)}`, {
        description: `${formatMoney(result.data.total)} collected`,
      })
      setTouched(false)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-6">
      <div className="w-48">
        <InputField
          id="dc-date"
          label="Day"
          type="date"
          max={today}
          value={summary.date}
          onChange={(d) => d && router.push(`?date=${d}`)}
        />
      </div>
      <div id="day-close-report" className="grid gap-4">
        {closed && (
          <Letterhead
            title="Day close"
            sub={`${cashier} · ${formatDate(summary.date)}`}
          />
        )}
        <Card className="gap-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-end">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">
                    {p.receipt}
                  </TableCell>
                  <TableCell>{p.student}</TableCell>
                  <TableCell>{p.method}</TableCell>
                  <TableCell className="text-end tabular-nums">
                    {formatMoney(p.amount, p.currency)}
                  </TableCell>
                </TableRow>
              ))}
              {summary.refunds.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">
                    {r.number}
                  </TableCell>
                  <TableCell>{r.student}</TableCell>
                  <TableCell>Cash refund paid out</TableCell>
                  <TableCell className="text-end tabular-nums">
                    {formatMoney(-r.amount, r.currency)}
                  </TableCell>
                </TableRow>
              ))}
              {!summary.payments.length && !summary.refunds.length && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    You took no payments on this day
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
        <Card className="gap-3 p-4 text-sm">
          <ul className="grid gap-1">
            {Object.entries(totals.byMethod).map(([m, v]) => (
              <li key={m} className="flex justify-between">
                <span>{m}</span>
                <span className="tabular-nums">{formatMoney(v)}</span>
              </li>
            ))}
            <li className="flex justify-between border-t pt-1 font-semibold">
              <span>Total (PKR)</span>
              <span className="tabular-nums">{formatMoney(totals.total)}</span>
            </li>
            {!!totals.cashRefunds && (
              <li className="flex justify-between">
                <span>Cash refunds paid out</span>
                <span className="tabular-nums">
                  {formatMoney(-totals.cashRefunds)}
                </span>
              </li>
            )}
          </ul>
          {closed ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Lock className="size-4" /> Closed. Cash counted{" "}
              {formatMoney(closed.countedCash)}
              {closed.variance !== 0 &&
                ` (difference ${formatMoney(closed.variance)}: ${closed.note})`}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <InputField
                id="dc-counted"
                label={`Cash counted (expected ${formatMoney(totals.expectedCash)})`}
                inputMode="numeric"
                value={counted}
                onChange={(v) => setCounted(v.replace(/\D/g, ""))}
                error={touched ? countError : null}
              />
              <Field data-invalid={touched && noteError ? true : undefined}>
                <FieldLabel htmlFor="dc-note">
                  Note{" "}
                  {counted !== "" && variance !== 0
                    ? `(difference ${formatMoney(variance)})`
                    : ""}
                </FieldLabel>
                <Textarea
                  id="dc-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {touched && noteError && <FieldError>{noteError}</FieldError>}
              </Field>
            </div>
          )}
        </Card>
      </div>
      <div className="flex justify-end gap-2">
        {closed ? (
          <PrintButton
            targetId="day-close-report"
            label="Print day-close report"
          />
        ) : (
          <Button onClick={close} disabled={saving}>
            <Lock /> Close day
          </Button>
        )}
      </div>

      <section className="grid gap-3">
        <SectionTitle
          title="Closed days"
          description="Every cashier's closed days, newest first."
        />
        <Card className="gap-0 py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>Cashier</TableHead>
                <TableHead className="text-end">Receipts</TableHead>
                <TableHead className="text-end">Collected</TableHead>
                <TableHead className="text-end">Cash expected</TableHead>
                <TableHead className="text-end">Cash counted</TableHead>
                <TableHead className="text-end">Difference</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {closes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(c.date)}
                  </TableCell>
                  <TableCell>
                    {c.cashier}
                    {c.note && (
                      <span className="block text-xs text-muted-foreground">
                        {c.note}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {c.receipts}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {formatMoney(c.total)}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {formatMoney(c.expectedCash)}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">
                    {formatMoney(c.countedCash)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-end tabular-nums",
                      c.variance !== 0 && "text-destructive",
                    )}
                  >
                    {formatMoney(c.variance)}
                  </TableCell>
                </TableRow>
              ))}
              {!closes.length && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-muted-foreground"
                  >
                    No day has been closed yet
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </section>
    </div>
  )
}
