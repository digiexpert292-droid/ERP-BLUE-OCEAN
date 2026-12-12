"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCheck, Clock, Landmark, ReceiptText, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { SectionTitle } from "@/components/shared/info-list"
import { PrintButton } from "@/components/shared/print-button"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { Letterhead } from "@/components/exams/letterhead"
import { Amount } from "@/components/accounting/shared"
import type { BankMatch } from "@/lib/accounting-rules"
import { parseCsv } from "@/lib/csv"
import { formatDate } from "@/lib/time"
import {
  importStatement,
  postBankCharges,
} from "@/server/modules/accounting/actions"
import type { Reconciliation } from "@/server/modules/accounting/bank"

const tones: Record<BankMatch["status"], StatusTone> = {
  Matched: "success",
  Unpresented: "warning",
  "Not in books": "danger",
}

/** Statement rows from a CSV of date (YYYY-MM-DD), description, amount; the header and blank rows are dropped. */
function statementRows(text: string) {
  return parseCsv(text).flatMap(
    ([date = "", description = "", amount = ""]) => {
      const n = Number(amount.replace(/,/g, "").trim())
      return /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) &&
        amount.trim() &&
        Number.isFinite(n)
        ? [
            {
              date: date.trim(),
              description: description.trim() || "—",
              amount: n,
            },
          ]
        : []
    },
  )
}

/** Bank book against the bank statement for one month, and the reconciliation statement. */
export function BankBookReconciliation({
  rec,
  monthLabel,
  banks,
  today,
  canEdit,
  windowDays,
}: {
  rec: Reconciliation
  monthLabel: string
  /** Bank accounts to choose from. */
  banks: { code: string; name: string }[]
  today: string
  canEdit: boolean
  windowDays: number
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const { matches, summary: r, book, statement } = rec
  const count = (s: BankMatch["status"]) =>
    matches.filter((m) => m.status === s).length
  const label = (m: BankMatch) => {
    const fromBook = book.find((b) => b.id === m.book?.id)
    const fromBank = statement.find((s) => s.id === m.bank?.id)
    return {
      number: fromBook?.number,
      text: fromBook?.narration ?? fromBank?.description ?? "",
    }
  }
  const go = (month: string, account = rec.account.code) =>
    router.push(`?month=${month}&account=${account}`)

  const upload = (text: string, name: string) =>
    start(async () => {
      const rows = statementRows(text)
      if (!rows.length) {
        toast.error(`No rows read from ${name}`, {
          description: "Use columns date (YYYY-MM-DD), description, amount.",
        })
        return
      }
      const result = await importStatement({
        accountCode: rec.account.code,
        rows,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`${result.data.added} statement rows added`, {
        description: result.data.skipped
          ? `${result.data.skipped} were already there.`
          : undefined,
      })
      router.refresh()
    })

  const postCharges = () =>
    start(async () => {
      const result = await postBankCharges({
        accountCode: rec.account.code,
        month: rec.month,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${result.data.number} posted`, {
        description: "Dr Bank charges, Cr the bank account.",
      })
      router.refresh()
    })

  const rows: { label: string; amount: number; total?: boolean }[] = [
    {
      label: "Balance as per bank statement",
      amount: r.bankBalance,
      total: true,
    },
    {
      label: "Less: cheques issued but not yet presented",
      amount: -r.unpresented,
    },
    { label: "Add: deposits in transit", amount: r.inTransit },
    {
      label: "Add: bank charges not yet in the books",
      amount: r.chargesNotInBooks,
    },
    {
      label: "Less: bank credits not yet in the books",
      amount: -r.creditsNotInBooks,
    },
    { label: "Balance as per bank book", amount: r.bookBalance, total: true },
  ]

  return (
    <div className="grid gap-4">
      <Card className="flex-row flex-wrap items-end gap-4 p-4">
        <div className="w-44">
          <InputField
            id="rec-month"
            label="Month"
            type="month"
            max={today.slice(0, 7)}
            value={rec.month}
            onChange={(m) => m && go(m)}
          />
        </div>
        {banks.length > 1 && (
          <div className="w-64">
            <ChoiceField
              id="rec-bank"
              label="Bank account"
              value={rec.account.code}
              options={banks.map((b) => ({ value: b.code, label: b.name }))}
              onChange={(code) => go(rec.month, code)}
            />
          </div>
        )}
        {canEdit && (
          <label className="ms-auto inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-muted">
            <Upload className="size-4" /> Upload bank statement (CSV)
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={saving}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void file.text().then((t) => upload(t, file.name))
                e.target.value = ""
              }}
            />
          </label>
        )}
        <p className="w-full text-xs text-muted-foreground">
          CSV columns: date (YYYY-MM-DD), description, amount (money in
          positive, money out negative). Rows already uploaded are skipped.
        </p>
      </Card>

      {!book.length && !statement.length ? (
        <EmptyState
          icon={Landmark}
          title={`Nothing in ${monthLabel}`}
          description="No bank movements in the books and no statement rows for this month yet."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Matched"
              value={String(count("Matched"))}
              icon={CheckCheck}
              tone="success"
            />
            <StatCard
              label="Unpresented (book only)"
              value={String(count("Unpresented"))}
              icon={Clock}
              tone="warning"
            />
            <StatCard
              label="Not in books (bank only)"
              value={String(count("Not in books"))}
              icon={Landmark}
              tone="danger"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <SectionTitle
                  title={`${rec.account.name} · ${monthLabel}`}
                  description={`Same amount within ${windowDays} days counts as a match; the nearest date wins.`}
                />
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Book date</TableHead>
                      <TableHead>Bank date</TableHead>
                      <TableHead>Entry</TableHead>
                      <TableHead className="text-end">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {matches.map((m, i) => {
                      const { number, text } = label(m)
                      return (
                        <TableRow key={i}>
                          <TableCell className="whitespace-nowrap">
                            {m.book ? formatDate(m.book.date) : "—"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {m.bank ? formatDate(m.bank.date) : "—"}
                          </TableCell>
                          <TableCell>
                            <div className="leading-tight">
                              {number && (
                                <p className="font-mono text-xs">{number}</p>
                              )}
                              <p className="max-w-80 truncate text-xs text-muted-foreground">
                                {text}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="text-end">
                            <Amount value={(m.book ?? m.bank)!.amount} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              status={m.status}
                              tone={tones[m.status]}
                            />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <div className="grid h-fit gap-4">
              <Card
                id="bank-reconciliation-print"
                className="gap-0 overflow-hidden py-0"
              >
                <Letterhead title="Bank reconciliation" sub={monthLabel} />
                <CardContent className="p-4">
                  <p className="mb-3 font-semibold">{rec.account.name}</p>
                  <dl className="grid gap-2 text-sm">
                    {rows.map((row) => (
                      <div
                        key={row.label}
                        className={
                          row.total
                            ? "flex justify-between gap-3 border-t pt-2 font-semibold first:border-t-0 first:pt-0"
                            : "flex justify-between gap-3"
                        }
                      >
                        <dt
                          className={
                            row.total ? undefined : "text-muted-foreground"
                          }
                        >
                          {row.label}
                        </dt>
                        <dd>
                          <Amount value={row.amount} strong={row.total} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
              <div className="flex flex-wrap justify-end gap-2">
                <PrintButton targetId="bank-reconciliation-print" />
                {canEdit && (
                  <Button
                    disabled={saving || r.chargesNotInBooks <= 0}
                    onClick={postCharges}
                  >
                    <ReceiptText /> Post bank charges
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
