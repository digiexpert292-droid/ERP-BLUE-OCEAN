import { RecordPaymentDialog } from "@/components/finance/record-payment-dialog"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { cashDate } from "@/server/modules/fees/cash-day"
import { payableInvoices } from "@/server/modules/fees/payments"

/**
 * The Record payment button with open invoices from the database; hidden for
 * roles that cannot take payments. Render it inside a Suspense boundary.
 */
export async function RecordPaymentAction({
  invoiceId,
  size,
  variant,
}: {
  /** Pay this invoice only (the invoice page). */
  invoiceId?: string
  size?: "default" | "sm"
  variant?: "default" | "outline"
}) {
  const ctx = await getContext()
  if (!(await canDo(ctx, "fees", "full"))) return null
  const [options, nextCashDate] = await Promise.all([
    payableInvoices(ctx, { invoiceId }),
    cashDate(ctx.db, ctx.viewer!.membershipId),
  ])
  if (invoiceId && !options.length) return null
  return (
    <RecordPaymentDialog
      options={options}
      today={campusToday()}
      cashDate={nextCashDate}
      defaultInvoiceId={invoiceId}
      size={size}
      variant={variant}
    />
  )
}
