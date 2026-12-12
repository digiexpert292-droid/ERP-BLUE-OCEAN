"use client"

import { useMemo, useState } from "react"
import { FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { PrintButton } from "@/components/shared/print-button"
import { Letterhead } from "@/components/exams/letterhead"
import { Amount, accountLabel } from "@/components/accounting/shared"
import {
  forCostCentre,
  ledger,
  type Account,
  type JournalEntry,
} from "@/lib/accounting-rules"
import type { CentreOption } from "@/components/accounting/voucher-editor"
import { downloadExcel } from "@/lib/excel"
import { formatDate } from "@/lib/time"

const ALL = "all"

/**
 * One account's ledger for a period: opening balance, lines with a running
 * balance, closing balance. Balances read in the account's normal direction.
 */
export function LedgerView({
  id,
  accounts,
  entries,
  costCentres,
  defaultAccount,
  defaultFrom,
  today,
}: {
  /** Unique per page; used for printing. */
  id: string
  /** Accounts to choose from; a single account hides the picker. */
  accounts: Account[]
  entries: JournalEntry[]
  costCentres: CentreOption[]
  defaultAccount: string
  defaultFrom: string
  today: string
}) {
  const [code, setCode] = useState(defaultAccount)
  const [from, setFrom] = useState(defaultFrom)
  const [to, setTo] = useState(today)
  const [centre, setCentre] = useState(ALL)
  const account = accounts.find((a) => a.code === code) ?? accounts[0]!

  const book = useMemo(
    () =>
      ledger(
        forCostCentre(entries, centre === ALL ? undefined : centre),
        account.code,
        from,
        to,
        account.type,
      ),
    [entries, centre, account, from, to],
  )
  const totalDebit = book.lines.reduce((n, l) => n + l.debit, 0)
  const totalCredit = book.lines.reduce((n, l) => n + l.credit, 0)
  const centreName =
    centre === ALL
      ? "All centres"
      : costCentres.find((c) => c.code === centre)?.name

  function exportExcel() {
    downloadExcel(`ledger-${account.code}-${from}-to-${to}`, [
      {
        name: account.code,
        rows: [
          {
            Date: from,
            Voucher: "",
            Narration: "Opening balance",
            Debit: null,
            Credit: null,
            Balance: book.opening,
          },
          ...book.lines.map((l) => ({
            Date: l.date,
            Voucher: l.number,
            Narration: l.narration,
            Debit: l.debit || null,
            Credit: l.credit || null,
            Balance: l.balance,
          })),
          {
            Date: to,
            Voucher: "",
            Narration: "Closing balance",
            Debit: totalDebit,
            Credit: totalCredit,
            Balance: book.closing,
          },
        ],
      },
    ])
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {accounts.length > 1 && (
            <ChoiceField
              id={`${id}-account`}
              label="Account"
              value={account.code}
              options={accounts.map((a) => ({
                value: a.code,
                label: accountLabel(a),
              }))}
              onChange={setCode}
            />
          )}
          <InputField
            id={`${id}-from`}
            label="From"
            type="date"
            value={from}
            onChange={setFrom}
          />
          <InputField
            id={`${id}-to`}
            label="To"
            type="date"
            value={to}
            onChange={setTo}
          />
          <ChoiceField
            id={`${id}-centre`}
            label="Cost centre"
            value={centre}
            options={[
              { value: ALL, label: "All centres" },
              ...costCentres.map((c) => ({ value: c.code, label: c.name })),
            ]}
            onChange={setCentre}
          />
        </CardContent>
      </Card>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={exportExcel}>
          <FileSpreadsheet /> Export Excel
        </Button>
        <PrintButton targetId={`${id}-print`} />
      </div>

      <Card id={`${id}-print`} className="gap-0 overflow-hidden py-0">
        <Letterhead
          title={`Ledger · ${centreName}`}
          sub={`${formatDate(from)} – ${formatDate(to)}`}
        />
        <CardContent className="p-4">
          <p className="mb-3 font-semibold">{accountLabel(account)}</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Voucher</TableHead>
                <TableHead>Narration</TableHead>
                <TableHead className="text-end">Debit</TableHead>
                <TableHead className="text-end">Credit</TableHead>
                <TableHead className="text-end">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-muted/40">
                <TableCell className="whitespace-nowrap">
                  {formatDate(from)}
                </TableCell>
                <TableCell />
                <TableCell className="font-medium">Opening balance</TableCell>
                <TableCell />
                <TableCell />
                <TableCell className="text-end">
                  <Amount value={book.opening} strong />
                </TableCell>
              </TableRow>
              {book.lines.map((l, i) => (
                <TableRow key={`${l.number}-${i}`}>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(l.date)}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {l.number}
                  </TableCell>
                  <TableCell className="max-w-96 truncate" title={l.narration}>
                    {l.narration}
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={l.debit} />
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={l.credit} />
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={l.balance} />
                  </TableCell>
                </TableRow>
              ))}
              {!book.lines.length && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No entries in this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">
                  Closing balance
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={totalDebit} strong />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={totalCredit} strong />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={book.closing} strong />
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
