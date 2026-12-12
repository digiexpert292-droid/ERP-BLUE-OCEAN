"use client"

import { useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { ChoiceField, InputField } from "@/components/shared/choice-field"
import { accountLabel, formatAmount } from "@/components/accounting/shared"
import {
  voucherError,
  voucherFixedSide,
  voucherKinds,
  type Account,
  type JournalEntry,
  type VoucherKind,
} from "@/lib/accounting-rules"
/** A cost centre a line can be tagged with. */
export type CentreOption = { code: string; name: string }
import { cn } from "@/lib/utils"

type DraftLine = {
  account: string
  costCentre: string
  debit: string
  credit: string
  memo: string
}

const NO_CENTRE = "none"
const emptyLine: DraftLine = {
  account: "",
  costCentre: NO_CENTRE,
  debit: "",
  credit: "",
  memo: "",
}

/** Two blank lines; payment / receipt vouchers start with their cash or bank line. */
function startingLines(kind: VoucherKind): DraftLine[] {
  const fixed = voucherFixedSide(kind)
  const first = fixed ? { ...emptyLine, account: fixed.account } : emptyLine
  return [first, emptyLine]
}

const rupees = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0

/** Sheet body for a new voucher. "Post" stays off until the voucher is valid. */
export function VoucherEditor({
  accounts,
  costCentres,
  closedUpTo,
  today,
  saving,
  onCancel,
  onPost,
}: {
  accounts: Account[]
  costCentres: CentreOption[]
  closedUpTo: string
  today: string
  saving: boolean
  onCancel: () => void
  /** Posts the voucher; the number is given when it is saved. */
  onPost: (entry: JournalEntry) => void
}) {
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

  const setLine = (i: number, patch: Partial<DraftLine>) =>
    setLines((list) => list.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  return (
    <>
      <SheetHeader className="border-b">
        <SheetTitle>New voucher</SheetTitle>
        <SheetDescription>
          Debits must equal credits. The number is given when it is posted.
          {closedUpTo &&
            ` Dates on or before ${closedUpTo} fall in a closed year.`}
        </SheetDescription>
      </SheetHeader>

      <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField
            id="v-kind"
            label="Voucher type"
            value={kind}
            options={voucherKinds.map((k) => ({
              value: k.kind,
              label: `${k.kind} · ${k.label}`,
            }))}
            onChange={(v) => {
              setKind(v as VoucherKind)
              setLines(startingLines(v as VoucherKind))
            }}
          />
          <InputField
            id="v-date"
            label="Date"
            type="date"
            value={date}
            onChange={setDate}
          />
        </div>
        <InputField
          id="v-narration"
          label="Narration"
          value={narration}
          onChange={setNarration}
          placeholder="What this voucher is for"
        />

        <div className="grid gap-3">
          {lines.map((l, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3">
              <div className="flex gap-2">
                <Select
                  value={l.account}
                  items={accountItems}
                  onValueChange={(v) => v && setLine(i, { account: v })}
                >
                  <SelectTrigger
                    className="min-w-0 flex-1"
                    aria-label={`Line ${i + 1} account`}
                  >
                    <SelectValue placeholder="Account" />
                  </SelectTrigger>
                  <SelectContent>
                    {accountItems.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove line ${i + 1}`}
                  disabled={lines.length <= 2}
                  onClick={() =>
                    setLines((list) => list.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_7rem_7rem]">
                <Select
                  value={l.costCentre}
                  items={centreItems}
                  onValueChange={(v) => v && setLine(i, { costCentre: v })}
                >
                  <SelectTrigger
                    className="col-span-2 w-full sm:col-span-1"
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
                  aria-label={`Line ${i + 1} debit`}
                  value={l.debit}
                  onChange={(e) => setLine(i, { debit: e.target.value })}
                />
                <Input
                  inputMode="numeric"
                  placeholder="Credit"
                  aria-label={`Line ${i + 1} credit`}
                  value={l.credit}
                  onChange={(e) => setLine(i, { credit: e.target.value })}
                />
              </div>
              <Input
                placeholder="Memo (optional)"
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
        </div>

        <dl className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Debits</dt>
            <dd className="font-medium tabular-nums">
              {formatAmount(totalDebit)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Credits</dt>
            <dd className="font-medium tabular-nums">
              {formatAmount(totalCredit)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Difference</dt>
            <dd
              className={cn(
                "font-medium tabular-nums",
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
      </div>

      <SheetFooter className="flex-row justify-end border-t">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!!error || saving} onClick={() => onPost(entry)}>
          {saving ? "Posting…" : "Post voucher"}
        </Button>
      </SheetFooter>
    </>
  )
}
