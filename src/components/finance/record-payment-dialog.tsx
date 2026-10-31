"use client"

import { useState } from "react"
import { CreditCard, Loader2, Printer } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ReceiptView, type ReceiptData } from "@/components/finance/shared"
import type { Invoice, PaymentMethod } from "@/lib/mock/finance"
import { allocate, paymentMethods } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { TODAY } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"

export type PayableInvoice = {
  invoice: Invoice
  student: string
  course: string
  batch: string
}

/** Records a payment against an invoice and shows the numbered receipt. */
export function RecordPaymentDialog({
  options,
  receiptNumber,
  defaultInvoiceId,
  size = "default",
  variant = "default",
}: {
  options: PayableInvoice[]
  /** Next number in the receipt sequence (from the server). */
  receiptNumber: string
  defaultInvoiceId?: string
  size?: "default" | "sm"
  variant?: "default" | "outline"
}) {
  const payable = options.filter((o) => o.invoice.balance > 0)
  const [open, setOpen] = useState(false)
  const homeCurrency = useTenant().settings.currency
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? payable[0]?.invoice.id ?? "",
  )
  const picked = options.find((o) => o.invoice.id === invoiceId)
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<PaymentMethod>("Cash")
  const [reference, setReference] = useState("")
  const [date, setDate] = useState(TODAY)
  const [saving, setSaving] = useState(false)
  const [receipt, setReceipt] = useState<ReceiptData | null>(null)

  const value = Number(amount) || 0
  const inv = picked?.invoice
  const plan = inv ? allocate(inv, value) : null
  const tooMuch = !!inv && value > inv.balance
  const needsRef = method !== "Cash"
  const valid =
    !!inv &&
    value > 0 &&
    !tooMuch &&
    date <= TODAY &&
    (!needsRef || !!reference)

  function reset(next: boolean) {
    setOpen(next)
    if (!next) {
      setReceipt(null)
      setAmount("")
      setReference("")
    }
  }

  async function save() {
    if (!inv || !picked || !plan) return
    setSaving(true)
    await new Promise((r) => setTimeout(r, 600)) // stands in for the API call
    const number = receiptNumber
    setReceipt({
      receipt: number,
      date,
      studentName: picked.student,
      studentId: inv.studentId,
      course: picked.course,
      batch: picked.batch,
      invoiceId: inv.id,
      amount: value,
      currency: inv.currency,
      method,
      reference: reference || undefined,
      allocations: plan.rows.map((r) => ({ label: r.label, amount: r.amount })),
      balanceAfter: inv.balance - value,
      recordedBy: "Ayesha Khan",
    })
    setSaving(false)
    toast.success(`Payment recorded · ${number}`, {
      description: `${formatMoney(value, inv.currency)} from ${picked.student}. Receipt sent by email & WhatsApp. (Demo)`,
    })
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger
        render={<Button size={size} variant={variant} />}
        disabled={!payable.length}
      >
        <CreditCard /> Record payment
      </DialogTrigger>
      <DialogContent className={receipt ? "sm:max-w-2xl" : "sm:max-w-lg"}>
        {receipt ? (
          <>
            <DialogHeader>
              <DialogTitle>Receipt {receipt.receipt}</DialogTitle>
              <DialogDescription>
                The payment is saved. Print the receipt or close.
              </DialogDescription>
            </DialogHeader>
            <div className="print-area max-h-[65vh] overflow-y-auto">
              <ReceiptView data={receipt} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => reset(false)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer /> Print receipt
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Record payment</DialogTitle>
              <DialogDescription>
                The amount goes to the oldest unpaid instalment first. A
                numbered receipt is created on save.
              </DialogDescription>
            </DialogHeader>
            <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="pay-inv">Invoice</FieldLabel>
                <Select
                  value={invoiceId}
                  items={payable.map((o) => ({
                    value: o.invoice.id,
                    label: `${o.student} · ${o.invoice.id}`,
                  }))}
                  onValueChange={(v) => v && setInvoiceId(v)}
                  disabled={!!defaultInvoiceId}
                >
                  <SelectTrigger id="pay-inv" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {payable.map((o) => (
                      <SelectItem key={o.invoice.id} value={o.invoice.id}>
                        {o.student} · {o.invoice.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {inv && (
                  <FieldDescription>
                    Balance {formatMoney(inv.balance, inv.currency)}
                  </FieldDescription>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="pay-amount">
                  Amount ({inv?.currency ?? homeCurrency})
                </FieldLabel>
                <Input
                  id="pay-amount"
                  inputMode="numeric"
                  value={amount}
                  aria-invalid={tooMuch || undefined}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                />
                {tooMuch ? (
                  <FieldDescription className="text-destructive">
                    More than the balance. Record a refund for overpayments.
                  </FieldDescription>
                ) : (
                  inv && (
                    <button
                      type="button"
                      className="w-fit text-xs text-ocean-600 hover:underline dark:text-wave-400"
                      onClick={() => setAmount(String(inv.balance))}
                    >
                      Pay full balance
                    </button>
                  )
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="pay-date">Date received</FieldLabel>
                <Input
                  id="pay-date"
                  type="date"
                  max={TODAY}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="pay-method">Method</FieldLabel>
                <Select
                  value={method}
                  items={paymentMethods.map((m) => ({ value: m, label: m }))}
                  onValueChange={(v) => v && setMethod(v as PaymentMethod)}
                >
                  <SelectTrigger id="pay-method" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="pay-ref">
                  Reference {needsRef ? "" : "(optional)"}
                </FieldLabel>
                <Input
                  id="pay-ref"
                  placeholder={
                    method === "Cheque" ? "Cheque number" : "Transaction ID"
                  }
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </Field>
              {plan && plan.rows.length > 0 && (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs sm:col-span-2">
                  <p className="mb-1.5 font-medium">Goes towards</p>
                  <ul className="grid gap-1">
                    {plan.rows.map((r) => (
                      <li key={r.label} className="flex justify-between gap-2">
                        <span className="text-muted-foreground">
                          {r.label}
                          {r.clears ? " — cleared" : " — part"}
                        </span>
                        <span className="tabular-nums">
                          {formatMoney(r.amount, inv!.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => reset(false)}>
                Cancel
              </Button>
              <Button disabled={!valid || saving} onClick={save}>
                {saving && <Loader2 className="animate-spin" />} Save & create
                receipt
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
