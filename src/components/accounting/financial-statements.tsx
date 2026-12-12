"use client"

import { useMemo, useState } from "react"
import { CheckCircle2, TriangleAlert } from "lucide-react"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Letterhead } from "@/components/exams/letterhead"
import {
  Amount,
  accountLabel,
  formatAmount,
} from "@/components/accounting/shared"
import {
  ALL_CENTRES,
  StatementControls,
  type StatementFilters,
} from "@/components/accounting/statement-controls"
import {
  balanceSheet,
  previousPeriod,
  profitAndLoss,
  trialBalance,
  yearStartFor,
  type Account,
  type JournalEntry,
  type StatementRow,
} from "@/lib/accounting-rules"
import type { CentreOption } from "@/components/accounting/voucher-editor"
import { downloadExcel, type SheetRow } from "@/lib/excel"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

type Line = { label: string; amount: number; previous?: number }

const tabs = [
  { id: "trial-balance", title: "Trial balance" },
  { id: "profit-loss", title: "Profit & loss" },
  { id: "balance-sheet", title: "Balance sheet" },
] as const
type TabId = (typeof tabs)[number]["id"]

/** Rows of `now`, with the same account's amount from `before` alongside. */
function withPrevious(now: StatementRow[], before?: StatementRow[]): Line[] {
  const codes = [
    ...new Set([...now, ...(before ?? [])].map((r) => r.account.code)),
  ]
  const find = (rows: StatementRow[] | undefined, code: string) =>
    rows?.find((r) => r.account.code === code)
  return codes.map((code) => {
    const row = (find(now, code) ?? find(before, code))!
    return {
      label: row.account.code ? accountLabel(row.account) : row.account.name,
      amount: find(now, code)?.amount ?? 0,
      previous: before ? (find(before, code)?.amount ?? 0) : undefined,
    }
  })
}

const sum = (lines: Line[], pick: (l: Line) => number | undefined) =>
  lines.reduce((n, l) => n + (pick(l) ?? 0), 0)

/** Trial balance, profit & loss and balance sheet from the journal. */
export function FinancialStatements({
  accounts,
  entries,
  costCentres,
  presets,
}: {
  accounts: Account[]
  entries: JournalEntry[]
  costCentres: CentreOption[]
  /** First preset is the starting period. */
  presets: { label: string; from: string; to: string }[]
}) {
  const [filters, setFilters] = useState<StatementFilters>({
    from: presets[0]!.from,
    to: presets[0]!.to,
    costCentre: ALL_CENTRES,
    compare: false,
  })
  const [tab, setTab] = useState<TabId>("trial-balance")
  const { from, to, compare } = filters
  const centre =
    filters.costCentre === ALL_CENTRES ? undefined : filters.costCentre
  const centreName = costCentres.find((c) => c.code === centre)?.name
  const prev = previousPeriod(from, to)

  const s = useMemo(() => {
    const tb = trialBalance(accounts, entries, to)
    const pl = profitAndLoss(accounts, entries, from, to, centre)
    const prevPl = compare
      ? profitAndLoss(accounts, entries, prev.from, prev.to, centre)
      : undefined
    const bs = balanceSheet(accounts, entries, to, yearStartFor(to))
    const prevBs = compare
      ? balanceSheet(accounts, entries, prev.to, yearStartFor(prev.to))
      : undefined
    const income = withPrevious(pl.income, prevPl?.income)
    const expenses = withPrevious(pl.expenses, prevPl?.expenses)
    const assets = withPrevious(bs.assets, prevBs?.assets)
    const liabilities = withPrevious(bs.liabilities, prevBs?.liabilities)
    const equity = [
      ...withPrevious(bs.equity, prevBs?.equity),
      {
        label: "Profit for the year so far",
        amount: bs.currentProfit,
        previous: prevBs?.currentProfit,
      },
    ]
    return {
      tb,
      pl,
      prevPl,
      bs,
      prevBs,
      income,
      expenses,
      assets,
      liabilities,
      equity,
    }
  }, [accounts, entries, from, to, centre, compare, prev.from, prev.to])

  const period = `${formatDate(from)} – ${formatDate(to)}`
  const difference = s.bs.totalAssets - s.bs.totalLiabilitiesAndEquity

  function exportExcel() {
    const lines = (section: string, rows: Line[]): SheetRow[] =>
      rows.map((l) => ({
        Section: section,
        Account: l.label,
        Amount: l.amount,
        ...(compare ? { Previous: l.previous ?? 0 } : {}),
      }))
    downloadExcel(`financial-statements-${from}-to-${to}`, [
      {
        name: "Trial balance",
        rows: [
          ...s.tb.rows.map((r) => ({
            Account: accountLabel(r.account),
            Debit: r.debit,
            Credit: r.credit,
          })),
          {
            Account: "Total",
            Debit: s.tb.totalDebit,
            Credit: s.tb.totalCredit,
          },
        ],
      },
      {
        name: "Profit & loss",
        rows: [
          ...lines("Income", s.income),
          ...lines("Expenses", s.expenses),
          {
            Section: "Net profit",
            Account: "",
            Amount: s.pl.net,
            ...(compare ? { Previous: s.prevPl?.net ?? 0 } : {}),
          },
        ],
      },
      {
        name: "Balance sheet",
        rows: [
          ...lines("Assets", s.assets),
          ...lines("Liabilities", s.liabilities),
          ...lines("Equity", s.equity),
          { Section: "Total assets", Account: "", Amount: s.bs.totalAssets },
          {
            Section: "Total liabilities & equity",
            Account: "",
            Amount: s.bs.totalLiabilitiesAndEquity,
          },
        ],
      },
    ])
  }

  return (
    <div className="grid gap-4">
      <StatementControls
        value={filters}
        onChange={setFilters}
        presets={presets}
        costCentres={costCentres}
        onExport={exportExcel}
        printTarget={tab}
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <TabsList className="mb-4">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="px-3">
              {t.title}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="trial-balance">
          <StatementCard
            id="trial-balance"
            title="Trial balance"
            sub={`As of ${formatDate(to)}`}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead className="text-end">Debit</TableHead>
                  <TableHead className="text-end">Credit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.tb.rows.map((r) => (
                  <TableRow key={r.account.code}>
                    <TableCell>{accountLabel(r.account)}</TableCell>
                    <TableCell className="text-end">
                      <Amount value={r.debit} />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount value={r.credit} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total</TableCell>
                  <TableCell className="text-end">
                    <Amount value={s.tb.totalDebit} strong />
                  </TableCell>
                  <TableCell className="text-end">
                    <Amount value={s.tb.totalCredit} strong />
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
            <BalanceCheck difference={s.tb.totalDebit - s.tb.totalCredit} />
          </StatementCard>
        </TabsContent>

        <TabsContent value="profit-loss">
          <StatementCard
            id="profit-loss"
            title={
              centreName ? `Profit & loss · ${centreName}` : "Profit & loss"
            }
            sub={period}
          >
            <Section title="Income" lines={s.income} compare={compare} />
            <Section title="Expenses" lines={s.expenses} compare={compare} />
            <TotalLine
              label={s.pl.net >= 0 ? "Net profit" : "Net loss"}
              amount={s.pl.net}
              previous={compare ? s.prevPl?.net : undefined}
            />
            {compare && (
              <p className="mt-2 text-xs text-muted-foreground">
                Previous: {formatDate(prev.from)} – {formatDate(prev.to)}
              </p>
            )}
          </StatementCard>
        </TabsContent>

        <TabsContent value="balance-sheet">
          <StatementCard
            id="balance-sheet"
            title="Balance sheet"
            sub={`As of ${formatDate(to)}`}
          >
            <Section title="Assets" lines={s.assets} compare={compare} />
            <TotalLine
              label="Total assets"
              amount={s.bs.totalAssets}
              previous={compare ? s.prevBs?.totalAssets : undefined}
            />
            <Section
              title="Liabilities"
              lines={s.liabilities}
              compare={compare}
            />
            <Section title="Equity" lines={s.equity} compare={compare} />
            <TotalLine
              label="Total liabilities & equity"
              amount={s.bs.totalLiabilitiesAndEquity}
              previous={
                compare ? s.prevBs?.totalLiabilitiesAndEquity : undefined
              }
            />
            <BalanceCheck difference={difference} />
          </StatementCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function StatementCard({
  id,
  title,
  sub,
  children,
}: {
  id: string
  title: string
  sub: string
  children: React.ReactNode
}) {
  return (
    <Card id={id} className="gap-0 overflow-hidden py-0">
      <Letterhead title={title} sub={sub} />
      <CardContent className="p-4">{children}</CardContent>
    </Card>
  )
}

function Section({
  title,
  lines,
  compare,
}: {
  title: string
  lines: Line[]
  compare: boolean
}) {
  return (
    <div className="mb-4">
      <div className="flex justify-between border-b pb-1 text-xs font-medium text-muted-foreground uppercase">
        <span>{title}</span>
        <span className="flex gap-6">
          {compare && <span className="w-28 text-end">Previous</span>}
          <span className="w-28 text-end">Amount</span>
        </span>
      </div>
      {lines.map((l) => (
        <div key={l.label} className="flex justify-between gap-3 py-1 text-sm">
          <span>{l.label}</span>
          <span className="flex gap-6">
            {compare && (
              <Amount
                value={l.previous ?? 0}
                className="w-28 text-end text-muted-foreground"
              />
            )}
            <Amount value={l.amount} className="w-28 text-end" />
          </span>
        </div>
      ))}
      {!lines.length && (
        <p className="py-1 text-sm text-muted-foreground">
          Nothing in this period.
        </p>
      )}
      <div className="flex justify-between border-t pt-1 text-sm font-medium">
        <span>Total {title.toLowerCase()}</span>
        <span className="flex gap-6">
          {compare && (
            <Amount
              value={sum(lines, (l) => l.previous)}
              className="w-28 text-end text-muted-foreground"
            />
          )}
          <Amount
            value={sum(lines, (l) => l.amount)}
            className="w-28 text-end"
          />
        </span>
      </div>
    </div>
  )
}

function TotalLine({
  label,
  amount,
  previous,
}: {
  label: string
  amount: number
  previous?: number
}) {
  return (
    <div className="mb-4 flex justify-between gap-3 rounded-md bg-muted/50 px-2 py-2 text-sm font-semibold">
      <span>{label}</span>
      <span className="flex gap-6">
        {previous !== undefined && (
          <Amount
            value={previous}
            className="w-28 text-end text-muted-foreground"
          />
        )}
        <Amount value={amount} className="w-28 text-end" />
      </span>
    </div>
  )
}

function BalanceCheck({ difference }: { difference: number }) {
  const ok = difference === 0
  return (
    <p
      className={cn(
        "mt-3 flex items-center gap-2 text-sm font-medium",
        ok ? "text-success" : "text-destructive",
      )}
    >
      {ok ? (
        <CheckCircle2 className="size-4" />
      ) : (
        <TriangleAlert className="size-4" />
      )}
      {ok ? "Balanced ✓" : `Out of balance by ${formatAmount(difference)}`}
    </p>
  )
}
