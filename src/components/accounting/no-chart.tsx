import Link from "next/link"
import { BookOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"

/** Shown on the books screens until the chart of accounts is set up. */
export function NoChart() {
  return (
    <EmptyState
      icon={BookOpen}
      title="No chart of accounts yet"
      description="Set up the chart of accounts first; the books fill in as fees, expenses and vouchers are posted."
      action={
        <Button nativeButton={false} render={<Link href="/admin/accounting" />}>
          Open the chart of accounts
        </Button>
      }
    />
  )
}
