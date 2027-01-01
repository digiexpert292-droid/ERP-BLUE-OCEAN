import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { BooksGap } from "@/server/modules/accounting/postings"

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/** Warns that figures read from the books leave out money recorded before the chart was set up. */
export function BooksBehind({ gap }: { gap: BooksGap }) {
  const missing = [
    gap.payments && count(gap.payments, "receipt"),
    gap.refunds && count(gap.refunds, "refund"),
    gap.expenses && count(gap.expenses, "expense"),
  ].filter(Boolean)
  if (!missing.length) return null
  return (
    <Alert className="mb-4 border-warning/40">
      <AlertTriangle className="text-warning" />
      <AlertTitle>These figures are not complete yet</AlertTitle>
      <AlertDescription>
        {missing.join(", ")} not in the books.{" "}
        {gap.chart ? (
          <>
            Open <Link href="/admin/accounting">Accounting</Link> and press
            “Post earlier fees and expenses”.
          </>
        ) : (
          <>
            Set up the chart of accounts in{" "}
            <Link href="/admin/accounting">Accounting</Link> first, then press
            “Post earlier fees and expenses”.
          </>
        )}
      </AlertDescription>
    </Alert>
  )
}
