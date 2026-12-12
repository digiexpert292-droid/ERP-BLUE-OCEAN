import type { StatusTone } from "@/components/shared/status-badge"
import type { AccountType, EntrySource } from "@/lib/accounting-rules"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

// Small display helpers shared by the accounting screens. No sample data.

export const accountTypeTone: Record<AccountType, StatusTone> = {
  Asset: "info",
  Liability: "warning",
  Equity: "neutral",
  Income: "success",
  Expense: "danger",
}

export const sourceTone: Record<EntrySource, StatusTone> = {
  Manual: "neutral",
  Fees: "success",
  Expenses: "danger",
  Payroll: "warning",
  Depreciation: "info",
  Bills: "warning",
  "Year close": "neutral",
}

/** Whole-rupee amount; negatives in brackets, as accountants write them. */
export function formatAmount(value: number) {
  const text = formatMoney(Math.abs(value))
  return value < 0 ? `(${text})` : text
}

/** A right-aligned amount cell; zero shows as a dash. */
export function Amount({
  value,
  strong,
  className,
}: {
  value: number
  strong?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "whitespace-nowrap tabular-nums",
        strong && "font-semibold",
        value < 0 && "text-destructive",
        className,
      )}
    >
      {value === 0 ? "—" : formatAmount(value)}
    </span>
  )
}

/** "1110 · Meezan Bank — current account". */
export const accountLabel = (a: { code: string; name: string }) =>
  `${a.code} · ${a.name}`
