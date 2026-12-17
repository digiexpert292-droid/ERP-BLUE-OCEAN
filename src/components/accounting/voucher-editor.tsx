"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Info, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { InputField } from "@/components/shared/choice-field"
import { accountLabel, formatAmount } from "@/components/accounting/shared"
import {
  voucherError,
  voucherFixedSide,
  voucherKinds,
  type Account,
  type JournalEntry,
  type VoucherKind,
} from "@/lib/accounting-rules"
import { cn } from "@/lib/utils"
import { postVoucher } from "@/server/modules/accounting/actions"

/** A cost centre a line can be tagged with. */
export type CentreOption = { code: string; name: string }

type DraftLine = {
  account: string
  costCentre: string
  debit: string
  credit: string
  memo: string
}

const VOUCHERS = "/admin/accounting/vouchers"
const NO_CENTRE = "none"
const emptyLine: DraftLine = {
  account: "",
  costCentre: NO_CENTRE,
  debit: "",
  credit: "",
  memo: "",
}

/** What each voucher type is for, in plain words, with an everyday example. */
const kindHelp: Record<VoucherKind, { what: string; example: string }> = {
  JV: {
    what: "For entries where no cash comes in or goes out, or money moves between your own accounts.",
    example:
      "Opening balance, cash taken out of the bank, fixing a wrong entry.",
  },
  CPV: {
    what: "Cash paid out from the office. Cash goes on the credit side.",
    example: "Paid Rs 2,000 cash for tea and snacks.",
  },
  CRV: {
    what: "Cash received into the office. Cash goes on the debit side.",
    example: "Owner put Rs 50,000 cash into the institute.",
  },
  BPV: {
    what: "Paid from the bank by cheque, transfer or card. Bank goes on the credit side.",
    example: "Paid the internet bill by bank transfer.",
  },
  BRV: {
    what: "Received into the bank. Bank goes on the debit side.",
    example: "A loan or grant deposited into the bank.",
  },
}

/** Two blank lines; payment / receipt vouchers start with their cash or bank line. */
function startingLines(kind: VoucherKind): DraftLine[] {
  const fixed = voucherFixedSide(kind)
  const first = fixed ? { ...emptyLine, account: fixed.account } : emptyLine
  return [first, emptyLine]
}

const rupees = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0

/** Full-page form for a new voucher. "Post" stays off until the voucher is valid. */
export function VoucherEditor({
  accounts,
  costCentres,
  closedUpTo,
  today,
}: {
  accounts: Account[]
  costCentres: CentreOption[]
  closedUpTo: string
  today: string
}) {
  const router = useRouter()
  const [saving, start] = useTransition()
  const [kind, setKind] = useState<VoucherKind>("JV")
  const [date, setDate] = useState(today)
  const [narration, setNarration] = useState("")
  const [lines, setLines] = useState<DraftLine[]>(startingLines("JV"))

  const entry: JournalEntry = {
    id: `new-${kind}`,
    number: "",
    kind,
    date,
    narration: narration.trim(),
    source: "Manual",
    lines: lines.map((l) => ({
      account: l.account,
      debit: rupees(l.debit),
      credit: rupees(l.credit),
      costCentre: l.costCentre === NO_CENTRE ? undefined : l.costCentre,
      memo: l.memo.trim() || undefined,
    })),
  }
  const totalDebit = entry.lines.reduce((n, l) => n + l.debit, 0)
  const totalCredit = entry.lines.reduce((n, l) => n + l.credit, 0)
  const error =
    voucherError(entry, closedUpTo || undefined) ??
    (entry.date > today ? "A voucher cannot be dated in the future." : null) ??
    (entry.narration ? null : "Add a narration.")

  const accountItems = accounts.map((a) => ({
    value: a.code,
    label: accountLabel(a),
  }))
  const centreItems = [
    { value: NO_CENTRE, label: "No centre" },
    ...costCentres.map((c) => ({ value: c.code, label: c.name })),
  ]
  const fixed = voucherFixedSide(kind)
  const fixedName = accounts.find((a) => a.code === fixed?.account)?.name

  const setLine = (i: number, patch: Partial<DraftLine>) =>
    setLines((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const chooseKind = (k: VoucherKind) => {
    setKind(k)
    setLines(startingLines(k))
  }

  const post = () =>
    start(async () => {
      const result = await postVoucher({
        kind: entry.kind,
        date: entry.date,
        narration: entry.narration,
        lines: entry.lines,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${result.data.number} posted`)
      router.push(VOUCHERS)
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Voucher type</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div
            role="radiogroup"
            aria-label="Voucher type"
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
          >
            {voucherKinds.map((k) => (
              <button
                key={k.kind}
                type="button"
                role="radio"
                aria-checked={kind === k.kind}
                onClick={() => chooseKind(k.kind)}
                className={cn(
                  "grid gap-1 rounded-lg border p-3 text-left text-sm transition-colors hover:bg-muted/50",
                  kind === k.kind &&
                    "border-primary bg-primary/5 ring-1 ring-primary",
                )}
              >
                <span className="font-medium">{k.label}</span>
                <span className="text-xs text-muted-foreground">{k.kind}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2 rounded-lg bg-muted/50 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="grid gap-1">
              <p>{kindHelp[kind].what}</p>
              <p className="text-muted-foreground">
                Example: {kindHelp[kind].example}
              </p>
              {fixed && fixedName && (
                <p className="text-muted-foreground">
                  Line 1 is already {fixedName}; put the amount in its{" "}
                  {fixed.side.toLowerCase()} column, and add the other account
                  below.
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <InputField
            id="v-date"
            label="Date"
            type="date"
            value={date}
            onChange={setDate}
          />
          <InputField
            id="v-narration"
            label="Narration"
            value={narration}
            onChange={setNarration}
            placeholder="What this voucher is for, e.g. Opening cash balance"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Accounts and amounts</CardTitle>
          <p className="text-sm text-muted-foreground">
            Debit is where the money goes (or what increases); credit is where
            it comes from. Total debits must equal total credits.
          </p>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="hidden gap-2 px-3 text-xs font-medium text-muted-foreground md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_8rem_8rem_2.25rem]">
            <span>Account</span>
            <span>Cost centre</span>
            <span className="text-right">Debit (Rs)</span>
            <span className="text-right">Credit (Rs)</span>
            <span />
          </div>
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_8rem_8rem_2.25rem]">
                <Select
                  value={l.account}
                  items={accountItems}
                  onValueChange={(v) => v && setLine(i, { account: v })}
                >
                  <SelectTrigger
                    className="col-span-2 w-full md:col-span-1"
                    aria-label={`Line ${i + 1} account`}
                  >
                    <SelectValue placeholder="Choose account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accountItems.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={l.costCentre}
                  items={centreItems}
                  onValueChange={(v) => v && setLine(i, { costCentre: v })}
                >
                  <SelectTrigger
                    className="col-span-2 w-full md:col-span-1"
                    aria-label={`Line ${i + 1} cost centre`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {centreItems.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  inputMode="numeric"
                  placeholder="Debit"
                  className="text-right tabular-nums"
                  aria-label={`Line ${i + 1} debit`}
                  value={l.debit}
                  onChange={(e) => setLine(i, { debit: e.target.value })}
                />
                <Input
                  inputMode="numeric"
                  placeholder="Credit"
                  className="text-right tabular-nums"
                  aria-label={`Line ${i + 1} credit`}
                  value={l.credit}
                  onChange={(e) => setLine(i, { credit: e.target.value })}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="col-span-2 justify-self-end md:col-span-1"
                  aria-label={`Remove line ${i + 1}`}
                  disabled={lines.length <= 2}
                  onClick={() =>
                    setLines((list) => list.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              <Input
                placeholder="Note for this line (optional)"
                aria-label={`Line ${i + 1} memo`}
                value={l.memo}
                onChange={(e) => setLine(i, { memo: e.target.value })}
              />
            </div>
          ))}
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => setLines((list) => [...list, emptyLine])}
          >
            <Plus /> Add line
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4">
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Total debit</dt>
              <dd className="text-lg font-medium tabular-nums">
                {formatAmount(totalDebit)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Total credit</dt>
              <dd className="text-lg font-medium tabular-nums">
                {formatAmount(totalCredit)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Difference</dt>
              <dd
                className={cn(
                  "text-lg font-medium tabular-nums",
                  totalDebit !== totalCredit
                    ? "text-destructive"
                    : "text-success",
                )}
              >
                {formatAmount(totalDebit - totalCredit)}
              </dd>
            </div>
          </dl>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            The voucher number is given when it is posted. A posted voucher is
            never edited; a mistake is cancelled with a reversal.
            {closedUpTo &&
              ` Dates on or before ${closedUpTo} fall in a closed year.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={VOUCHERS} />}
            >
              Cancel
            </Button>
            <Button disabled={!!error || saving} onClick={post}>
              {saving ? "Posting…" : "Post voucher"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
