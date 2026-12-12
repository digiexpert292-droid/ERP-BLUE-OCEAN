import { Letterhead } from "@/components/exams/letterhead"
import { amountInWords } from "@/components/finance/shared"
import { Amount } from "@/components/accounting/shared"
import {
  voucherKinds,
  type Account,
  type JournalEntry,
} from "@/lib/accounting-rules"
import { formatDate } from "@/lib/time"

/** A printable voucher with lines, totals and signature boxes. No sample data. */
export function VoucherPrint({
  entry,
  accounts,
  id,
}: {
  entry: JournalEntry
  accounts: Account[]
  id?: string
}) {
  const name = (code: string) =>
    accounts.find((a) => a.code === code)?.name ?? code
  const total = entry.lines.reduce((n, l) => n + l.debit, 0)
  const kindLabel =
    voucherKinds.find((k) => k.kind === entry.kind)?.label ?? entry.kind
  return (
    <div id={id} className="overflow-hidden rounded-lg border bg-card text-sm">
      <Letterhead title={kindLabel} sub={entry.number} />
      <div className="grid gap-4 p-5">
        <div className="flex flex-wrap justify-between gap-2">
          <p>
            <span className="text-muted-foreground">Date: </span>
            {formatDate(entry.date)}
          </p>
          {entry.source && entry.source !== "Manual" && (
            <p className="text-muted-foreground">
              Posted automatically from {entry.source}
            </p>
          )}
        </div>
        <p>{entry.narration}</p>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b text-start text-xs text-muted-foreground">
              <th className="py-1.5 text-start font-medium">Account</th>
              <th className="py-1.5 text-start font-medium">Centre</th>
              <th className="py-1.5 text-end font-medium">Debit</th>
              <th className="py-1.5 text-end font-medium">Credit</th>
            </tr>
          </thead>
          <tbody>
            {entry.lines.map((l, i) => (
              <tr key={i} className="border-b align-top">
                <td className="py-1.5">
                  <span className="font-mono text-xs">{l.account}</span>{" "}
                  {name(l.account)}
                  {l.memo && (
                    <span className="block text-xs text-muted-foreground">
                      {l.memo}
                    </span>
                  )}
                </td>
                <td className="py-1.5">{l.costCentre ?? "—"}</td>
                <td className="py-1.5 text-end">
                  <Amount value={l.debit} />
                </td>
                <td className="py-1.5 text-end">
                  <Amount value={l.credit} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <td className="py-2" colSpan={2}>
                Total
              </td>
              <td className="py-2 text-end">
                <Amount value={total} />
              </td>
              <td className="py-2 text-end">
                <Amount value={total} />
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="text-xs text-muted-foreground capitalize">
          {amountInWords(total, "PKR")}
        </p>
        <div className="mt-8 grid grid-cols-3 gap-6 text-center text-xs text-muted-foreground">
          {["Prepared by", "Checked by", "Approved by"].map((s) => (
            <p key={s} className="border-t pt-2">
              {s}
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}
