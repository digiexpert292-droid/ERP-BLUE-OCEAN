// Refunds tab of the Payments page.
import { Banknote, Clock, Undo2 } from "lucide-react"
import { StatCard } from "@/components/shared/stat-card"
import { RefundsManager } from "@/components/finance/approvals"
import { toPkr } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  adjustableInvoices,
  listRefunds,
  type RefundRow,
} from "@/server/modules/fees/adjustments"
import { cashDate } from "@/server/modules/fees/cash-day"

const sum = (rows: RefundRow[]) =>
  rows.reduce((n, r) => n + toPkr(r.amount, r.currency), 0)

export async function RefundsTab() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, invoices, canDecide, nextCashDate] = await Promise.all([
    listRefunds(ctx),
    adjustableInvoices(ctx),
    canDo(ctx, "fees", "full"),
    cashDate(ctx.db, ctx.viewer!.membershipId),
  ])
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Waiting for approval"
          value={String(rows.filter((r) => r.status === "Pending").length)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Approved, not paid"
          value={formatMoney(sum(rows.filter((r) => r.status === "Approved")))}
          icon={Undo2}
          tone="ocean"
        />
        <StatCard
          label="Refunded this year"
          value={formatMoney(
            sum(
              rows.filter(
                (r) =>
                  r.status === "Paid" &&
                  r.paidOn?.startsWith(today.slice(0, 4)),
              ),
            ),
          )}
          icon={Banknote}
        />
      </div>
      <RefundsManager
        rows={rows}
        invoices={invoices}
        canDecide={canDecide}
        today={today}
        cashDate={nextCashDate}
      />
    </>
  )
}
