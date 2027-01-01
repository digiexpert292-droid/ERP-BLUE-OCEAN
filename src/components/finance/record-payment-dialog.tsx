"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CreditCard, Loader2 } from "lucide-react"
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
import {
  allocate,
  paymentMethods,
  type PaymentMethod,
} from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"
import { recordPayment } from "@/server/modules/fees/actions"
import type { PayableInvoice } from "@/server/modules/fees/payments"

export type { PayableInvoice }

/** Records a payment against an invoice, then opens its numbered receipt. */
export function RecordPaymentDialog({
  options,
  today,
  cashDate,
  defaultInvoiceId,
  size = "default",
  variant = "default",
}: {
  options: PayableInvoice[]
  /** Campus date: the latest date a payment can be received on. */
  today: string
  /** The date cash goes on now: tomorrow once the viewer has closed today. */
  cashDate: string
  defaultInvoiceId?: string
  size?: "default" | "sm"
  variant?: "default" | "outline"
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const homeCurrency = useTenant().settings.currency
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? options[0]?.id ?? "",
  )
  const inv = options.find((o) => o.id === invoiceId)
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<PaymentMethod>("Cash")
  const [reference, setReference] = useState("")
  const [date, setDate] = useState(cashDate)
  const [saving, startSaving] = useTransition()

  const value = Number(amount) || 0
  const plan = inv ? allocate(inv, value) : null
  const tooMuch = !!inv && value > inv.balance
  const needsRef = method !== "Cash"
  const latest = method === "Cash" ? cashDate : today
  const dayClosed = method === "Cash" && cashDate > today && date === today
  const valid =
    !!inv &&
    value > 0 &&
    !tooMuch &&
    !!date &&
    date <= latest &&
    !dayClosed &&
    (!needsRef || !!reference.trim())

  function reset(next: boolean) {
    setOpen(next)
    if (!next) {
      setAmount("")
      setReference("")
      setMethod("Cash")
      setDate(cashDate)
    }
  }

  const save = () =>
    startSaving(async () => {
      if (!inv) return
      const result = await recordPayment({
        invoiceId: inv.id,
        amount: value,
        method,
        reference,
        paidOn: date,
      })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Payment recorded · ${result.data.receipt}`, {
        description: `${formatMoney(value, inv.currency)} from ${inv.student}.`,
      })
      reset(false)
      router.push(`/admin/finance/payments/${result.data.paymentId}`)
      router.refresh()
    })

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger
        render={<Button size={size} variant={variant} />}
        disabled={!options.length}
      >
        <CreditCard /> Record payment
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            The amount goes to the oldest unpaid instalment first. A numbered
            receipt is created on save.
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="pay-inv">Invoice</FieldLabel>
            <Select
              value={invoiceId}
              items={options.map((o) => ({
                value: o.id,
                label: `${o.student} · ${o.number}`,
              }))}
              onValueChange={(v) => v && setInvoiceId(v)}
              disabled={!!defaultInvoiceId}
            >
              <SelectTrigger id="pay-inv" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.student} · {o.number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {inv && (
              <FieldDescription>
                {inv.batch} · balance {formatMoney(inv.balance, inv.currency)}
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
              max={latest}
              value={date}
              aria-invalid={dayClosed || undefined}
              onChange={(e) => setDate(e.target.value)}
            />
            {method === "Cash" && cashDate > today && (
              <FieldDescription
                className={dayClosed ? "text-destructive" : undefined}
              >
                You closed {formatDate(today)}. Cash taken now goes on{" "}
                {formatDate(cashDate)}.
              </FieldDescription>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="pay-method">Method</FieldLabel>
            <Select
              value={method}
              items={paymentMethods.map((m) => ({ value: m, label: m }))}
              onValueChange={(v) => {
                if (!v) return
                setMethod(v as PaymentMethod)
                // After a day close cash goes on tomorrow, the rest on today.
                if (cashDate > today && (date === today || date === cashDate))
                  setDate(v === "Cash" ? cashDate : today)
              }}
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
      </DialogContent>
    </Dialog>
  )
}
