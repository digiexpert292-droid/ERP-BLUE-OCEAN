"use client"

import { useState } from "react"
import { BellRing, Percent, Undo2 } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import type { PayableInvoice } from "@/components/finance/record-payment-dialog"
import type { DiscountKind, PaymentMethod } from "@/lib/mock/finance"
import { discountKinds, paymentMethods } from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { useTenant } from "@/components/layout/tenant-provider"

export { PrintButton } from "@/components/shared/print-button"

export function ReminderButton({
  student,
  amount,
}: {
  student: string
  amount: string
}) {
  return (
    <Button
      variant="outline"
      onClick={() =>
        toast.success(`Reminder sent to ${student}`, {
          description: `${amount} due · email, SMS & WhatsApp to student and guardian. (Demo)`,
        })
      }
    >
      <BellRing /> Send reminder
    </Button>
  )
}

function InvoicePicker({
  id,
  options,
  value,
  onChange,
  locked,
}: {
  id: string
  options: PayableInvoice[]
  value: string
  onChange: (v: string) => void
  locked: boolean
}) {
  return (
    <Select
      value={value}
      items={options.map((o) => ({
        value: o.invoice.id,
        label: `${o.student} · ${o.invoice.id}`,
      }))}
      onValueChange={(v) => v && onChange(v)}
      disabled={locked}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.invoice.id} value={o.invoice.id}>
            {o.student} · {o.invoice.id}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Discount or scholarship request; it waits for Admin approval before the invoice changes. */
export function RequestDiscountDialog({
  options,
  defaultInvoiceId,
  onRequested,
}: {
  options: PayableInvoice[]
  defaultInvoiceId?: string
  onRequested?: (r: {
    invoiceId: string
    kind: DiscountKind
    percent: number
    amount: number
    reason: string
  }) => void
}) {
  const [open, setOpen] = useState(false)
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? options[0]?.invoice.id ?? "",
  )
  const [kind, setKind] = useState<DiscountKind>("Merit scholarship")
  const [percent, setPercent] = useState("10")
  const [reason, setReason] = useState("")
  const picked = options.find((o) => o.invoice.id === invoiceId)
  const pct = Math.min(100, Number(percent) || 0)
  const amount = picked ? Math.round((picked.invoice.subtotal * pct) / 100) : 0
  const valid = !!picked && pct > 0 && reason.trim().length >= 5

  function submit() {
    onRequested?.({ invoiceId, kind, percent: pct, amount, reason })
    toast.success("Discount request sent for approval", {
      description: `${pct}% ${kind.toLowerCase()} for ${picked!.student}. Admin is notified. (Demo)`,
    })
    setOpen(false)
    setReason("")
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Percent /> Request discount
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request discount or scholarship</DialogTitle>
          <DialogDescription>
            Every discount needs Admin approval. The invoice and instalments
            change only after it is approved.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="dsc-inv">Invoice</FieldLabel>
            <InvoicePicker
              id="dsc-inv"
              options={options}
              value={invoiceId}
              onChange={setInvoiceId}
              locked={!!defaultInvoiceId}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="dsc-kind">Type</FieldLabel>
            <Select
              value={kind}
              items={discountKinds.map((k) => ({ value: k, label: k }))}
              onValueChange={(v) => v && setKind(v as DiscountKind)}
            >
              <SelectTrigger id="dsc-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {discountKinds.map((k) => (
                  <SelectItem key={k} value={k}>
                    {k}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="dsc-pct">Percent of fee</FieldLabel>
            <Input
              id="dsc-pct"
              inputMode="numeric"
              value={percent}
              onChange={(e) => setPercent(e.target.value.replace(/\D/g, ""))}
            />
            {picked && (
              <FieldDescription>
                = {formatMoney(amount, picked.invoice.currency)}
              </FieldDescription>
            )}
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="dsc-reason">Reason</FieldLabel>
            <Textarea
              id="dsc-reason"
              rows={3}
              placeholder="e.g. Sibling enrolled in HND Computing"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={submit}>
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Refund request against money already paid on an invoice; needs Admin approval. */
export function RequestRefundDialog({
  options,
  defaultInvoiceId,
  onRequested,
}: {
  options: PayableInvoice[]
  defaultInvoiceId?: string
  onRequested?: (r: {
    invoiceId: string
    amount: number
    method: PaymentMethod
    reason: string
  }) => void
}) {
  const refundable = options.filter((o) => o.invoice.paid > 0)
  const [open, setOpen] = useState(false)
  const homeCurrency = useTenant().settings.currency
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? refundable[0]?.invoice.id ?? "",
  )
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<PaymentMethod>("Bank transfer")
  const [reason, setReason] = useState("")
  const picked = refundable.find((o) => o.invoice.id === invoiceId)
  const value = Number(amount) || 0
  const max = picked ? picked.invoice.paid - picked.invoice.refunded : 0
  const valid =
    !!picked && value > 0 && value <= max && reason.trim().length >= 5

  function submit() {
    onRequested?.({ invoiceId, amount: value, method, reason })
    toast.success("Refund request sent for approval", {
      description: `${formatMoney(value, picked!.invoice.currency)} for ${picked!.student}. (Demo)`,
    })
    setOpen(false)
    setAmount("")
    setReason("")
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" />}
        disabled={!refundable.length}
      >
        <Undo2 /> Request refund
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request refund</DialogTitle>
          <DialogDescription>
            Admin approves the refund, then Accounts pays it and marks it paid.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="rfd-inv">Invoice</FieldLabel>
            <InvoicePicker
              id="rfd-inv"
              options={refundable}
              value={invoiceId}
              onChange={setInvoiceId}
              locked={!!defaultInvoiceId}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="rfd-amount">
              Amount ({picked?.invoice.currency ?? homeCurrency})
            </FieldLabel>
            <Input
              id="rfd-amount"
              inputMode="numeric"
              value={amount}
              aria-invalid={value > max || undefined}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            />
            {picked && (
              <FieldDescription
                className={value > max ? "text-destructive" : undefined}
              >
                Up to {formatMoney(max, picked.invoice.currency)} paid
              </FieldDescription>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="rfd-method">Pay back by</FieldLabel>
            <Select
              value={method}
              items={paymentMethods.map((m) => ({ value: m, label: m }))}
              onValueChange={(v) => v && setMethod(v as PaymentMethod)}
            >
              <SelectTrigger id="rfd-method" className="w-full">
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
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="rfd-reason">Reason</FieldLabel>
            <Textarea
              id="rfd-reason"
              rows={3}
              placeholder="e.g. Duplicate bank transfer"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={submit}>
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
