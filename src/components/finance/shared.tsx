import type { StatusTone } from "@/components/shared/status-badge"
import type { ReceiptData } from "@/lib/finance-rules"
import type { InvoiceStatusLabel as InvoiceStatus } from "@/lib/finance-rules"

type ApprovalStatus = "Pending" | "Approved" | "Rejected"
type RefundStatus = ApprovalStatus | "Paid"
import { formatMoney, type Currency } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

export type { ReceiptData }

export const invoiceTone: Record<InvoiceStatus, StatusTone> = {
  Paid: "success",
  Partial: "warning",
  Issued: "info",
  Overdue: "danger",
  Cancelled: "neutral",
}

export const approvalTone: Record<ApprovalStatus, StatusTone> = {
  Pending: "warning",
  Approved: "success",
  Rejected: "danger",
}

export const refundTone: Record<RefundStatus, StatusTone> = {
  Pending: "warning",
  Approved: "info",
  Rejected: "danger",
  Paid: "success",
}

const ones = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
]
const tens = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
]

function below1000(n: number): string {
  const h = Math.floor(n / 100)
  const r = n % 100
  const rest =
    r < 20
      ? ones[r]!
      : `${tens[Math.floor(r / 10)]}${r % 10 ? "-" + ones[r % 10] : ""}`
  return [h ? `${ones[h]} hundred` : "", rest].filter(Boolean).join(" ")
}

/** Whole amount in words for receipts, e.g. "one lakh twenty thousand". */
export function amountInWords(amount: number, currency: Currency) {
  let n = Math.round(amount)
  if (!n) return "zero"
  const parts: string[] = []
  // South Asian grouping for rupees (lakh, crore); thousands/millions otherwise.
  const units: [number, string][] =
    currency === "PKR"
      ? [
          [10_000_000, "crore"],
          [100_000, "lakh"],
          [1000, "thousand"],
        ]
      : [
          [1_000_000, "million"],
          [1000, "thousand"],
        ]
  for (const [size, name] of units) {
    if (n >= size) {
      parts.push(`${below1000(Math.floor(n / size))} ${name}`)
      n %= size
    }
  }
  if (n) parts.push(below1000(n))
  const word = { PKR: "rupees", SAR: "riyals", EUR: "euros" }[currency]
  return `${parts.join(" ")} ${word} only`
}

/** Printable receipt; wrap the page or dialog body in `.print-area` to print only this. */
/** A printable receipt. A voided one carries a VOID stamp, on screen and on paper. */
export function ReceiptView({
  data,
  voided = false,
}: {
  data: ReceiptData
  voided?: boolean
}) {
  const money = (n: number) => formatMoney(n, data.currency)
  return (
    <div className="receipt relative mx-auto w-full max-w-2xl overflow-hidden rounded-xl bg-white text-sm text-navy-900 shadow-sm ring-1 ring-black/10">
      {voided && (
        <div
          aria-label="Voided receipt"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <span className="-rotate-[24deg] rounded-xl border-[6px] border-red-600/60 px-8 py-1 text-7xl font-black tracking-[0.2em] text-red-600/50 print:text-red-600/60">
            VOID
          </span>
        </div>
      )}
      <div className="flex items-center gap-3 bg-gradient-to-r from-navy-900 to-navy-700 px-5 py-4 text-white">
        <TenantLogo size={40} className="size-10 rounded-lg bg-white p-1" />
        <div className="min-w-0 leading-tight">
          <p className="font-display text-base font-bold tracking-wide">
            <TenantText field="wordmark" />
          </p>
          <p className="text-[10px] tracking-[0.18em] text-wave-400 uppercase">
            <TenantText field="subline" />
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs tracking-wider text-white/70 uppercase">
            Payment receipt
          </p>
          <p className="font-mono text-sm font-semibold">{data.receipt}</p>
        </div>
      </div>

      <div className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2">
        {[
          ["Received from", `${data.studentName} (${data.studentId})`],
          ["Date", formatDate(data.date)],
          ["Course", data.course],
          ["Batch", data.batch],
          ["Invoice", data.invoiceId],
          [
            "Method",
            data.reference ? `${data.method} · ${data.reference}` : data.method,
          ],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="truncate font-medium">{value}</p>
          </div>
        ))}
      </div>

      <table className="w-full border-t text-sm">
        <thead className="bg-gray-50 text-xs text-gray-500">
          <tr>
            <th className="px-5 py-2 text-left font-medium">Paid towards</th>
            <th className="px-5 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.allocations.map((a) => (
            <tr key={a.label} className="border-t">
              <td className="px-5 py-2">{a.label}</td>
              <td className="px-5 py-2 text-right tabular-nums">
                {money(a.amount)}
              </td>
            </tr>
          ))}
          <tr className="border-t bg-wave-50 font-semibold">
            <td className="px-5 py-2.5">Total received</td>
            <td className="px-5 py-2.5 text-right text-base tabular-nums">
              {money(data.amount)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="grid gap-4 border-t p-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="text-xs text-gray-600">
          <p className="first-letter:uppercase">
            {amountInWords(data.amount, data.currency)}.
          </p>
          <p className="mt-1">
            Balance after this payment:{" "}
            <span className="font-semibold text-navy-900">
              {money(data.balanceAfter)}
            </span>
          </p>
          <p className="mt-3 text-gray-400">
            Computer-generated receipt — no signature needed. Fees are not
            refundable except under the refund policy.
          </p>
        </div>
        <div className="text-center text-xs">
          <div className="mb-1 h-8 w-40 border-b border-gray-300" />
          <p className="text-gray-500">Received by {data.recordedBy}</p>
        </div>
      </div>
      <div className="h-1.5 bg-gradient-to-r from-wave-400 via-ocean-500 to-navy-700" />
    </div>
  )
}
