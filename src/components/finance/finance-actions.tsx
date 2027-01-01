"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { HandCoins, Percent, Undo2 } from "lucide-react"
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
import {
  discountKinds,
  paymentMethods,
  type DiscountKind,
  type PaymentMethod,
} from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { useTenant } from "@/components/layout/tenant-provider"
import type { ActionResult } from "@/server/actions/define-action"
import {
  requestDiscount,
  requestRefund,
  requestWaiver,
} from "@/server/modules/fees/actions"
import type { AdjustableInvoice } from "@/server/modules/fees/adjustments"

export { PrintButton } from "@/components/shared/print-button"

function InvoicePicker({
  id,
  options,
  value,
  onChange,
  locked,
}: {
  id: string
  options: AdjustableInvoice[]
  value: string
  onChange: (v: string) => void
  locked: boolean
}) {
  return (
    <Select
      value={value}
      items={options.map((o) => ({
        value: o.id,
        label: `${o.student} · ${o.number}`,
      }))}
      onValueChange={(v) => v && onChange(v)}
      disabled={locked}
    >
      <SelectTrigger id={id} className="w-full">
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
  )
}

/** Sends a request through a server action, reports errors and refreshes on success. */
function useRequest() {
  const router = useRouter()
  const [saving, start] = useTransition()
  const send = <T,>(
    call: () => Promise<ActionResult<T>>,
    done: (data: T) => void,
  ) =>
    start(async () => {
      const result = await call()
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      done(result.data)
      router.refresh()
    })
  return { saving, send }
}

/** Discount or scholarship request; the invoice changes only once someone else approves it. */
export function RequestDiscountDialog({
  options: all,
  defaultInvoiceId,
}: {
  options: AdjustableInvoice[]
  defaultInvoiceId?: string
}) {
  // A discount only comes off fee that is still unpaid.
  const options = all.filter((o) => o.unpaidFee > 0)
  const [open, setOpen] = useState(false)
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? options[0]?.id ?? "",
  )
  const [kind, setKind] = useState<DiscountKind>("Merit scholarship")
  const [percent, setPercent] = useState("10")
  const [reason, setReason] = useState("")
  const { saving, send } = useRequest()
  const picked = options.find((o) => o.id === invoiceId)
  const pct = Math.min(100, Number(percent) || 0)
  const amount = picked ? Math.round((picked.subtotal * pct) / 100) : 0
  const tooMuch = !!picked && amount > picked.unpaidFee
  const valid = !!picked && pct > 0 && !tooMuch && reason.trim().length >= 5

  const submit = () =>
    send(
      () => requestDiscount({ invoiceId, kind, percent: pct, reason }),
      () => {
        toast.success("Discount request sent for approval", {
          description: `${pct}% ${kind.toLowerCase()} for ${picked!.student}.`,
        })
        setOpen(false)
        setReason("")
      },
    )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" />}
        disabled={!options.length}
      >
        <Percent /> Request discount
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request discount or scholarship</DialogTitle>
          <DialogDescription>
            Someone other than you approves it. The unpaid instalments come down
            only after it is approved.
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
              aria-invalid={tooMuch || undefined}
              onChange={(e) => setPercent(e.target.value.replace(/\D/g, ""))}
            />
            {picked && (
              <FieldDescription className={tooMuch ? "text-destructive" : ""}>
                = {formatMoney(amount, picked.currency)}
                {tooMuch &&
                  `, more than the unpaid fee of ${formatMoney(picked.unpaidFee, picked.currency)}`}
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
          <Button disabled={!valid || saving} onClick={submit}>
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Write-off of part of what is owed (charged late fees first); needs another approver. */
export function RequestWaiverDialog({
  options,
  defaultInvoiceId,
}: {
  options: AdjustableInvoice[]
  defaultInvoiceId?: string
}) {
  const open_ = options.filter((o) => o.balance > 0)
  const [open, setOpen] = useState(false)
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? open_[0]?.id ?? "",
  )
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const { saving, send } = useRequest()
  const picked = open_.find((o) => o.id === invoiceId)
  const value = Number(amount) || 0
  const tooMuch = !!picked && value > picked.balance
  const valid = !!picked && value > 0 && !tooMuch && reason.trim().length >= 5

  const submit = () =>
    send(
      () => requestWaiver({ invoiceId, amount: value, reason }),
      () => {
        toast.success("Waiver request sent for approval", {
          description: `${formatMoney(value, picked!.currency)} for ${picked!.student}.`,
        })
        setOpen(false)
        setAmount("")
        setReason("")
      },
    )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" />}
        disabled={!open_.length}
      >
        <HandCoins /> Request waiver
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request waiver</DialogTitle>
          <DialogDescription>
            A waiver writes off part of what is owed: charged late fees first,
            then the unpaid fee. Someone other than you approves it.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="wv-inv">Invoice</FieldLabel>
            <InvoicePicker
              id="wv-inv"
              options={open_}
              value={invoiceId}
              onChange={setInvoiceId}
              locked={!!defaultInvoiceId}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="wv-amount">
              Amount ({picked?.currency ?? "PKR"})
            </FieldLabel>
            <Input
              id="wv-amount"
              inputMode="numeric"
              value={amount}
              aria-invalid={tooMuch || undefined}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
            />
            {picked && (
              <FieldDescription
                className={tooMuch ? "text-destructive" : undefined}
              >
                Up to {formatMoney(picked.balance, picked.currency)} owed
              </FieldDescription>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="wv-reason">Reason</FieldLabel>
            <Textarea
              id="wv-reason"
              rows={3}
              placeholder="e.g. Late fee charged during the bank strike"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!valid || saving} onClick={submit}>
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Refund request against money already paid on an invoice; needs another approver. */
export function RequestRefundDialog({
  options,
  defaultInvoiceId,
}: {
  options: AdjustableInvoice[]
  defaultInvoiceId?: string
}) {
  const refundable = options.filter((o) => o.refundable > 0)
  const [open, setOpen] = useState(false)
  const homeCurrency = useTenant().settings.currency
  const [invoiceId, setInvoiceId] = useState(
    defaultInvoiceId ?? refundable[0]?.id ?? "",
  )
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<PaymentMethod>("Bank transfer")
  const [reason, setReason] = useState("")
  const { saving, send } = useRequest()
  const picked = refundable.find((o) => o.id === invoiceId)
  const value = Number(amount) || 0
  const max = picked?.refundable ?? 0
  const valid =
    !!picked && value > 0 && value <= max && reason.trim().length >= 5

  const submit = () =>
    send(
      () => requestRefund({ invoiceId, amount: value, method, reason }),
      (r) => {
        toast.success(`Refund ${r.number} sent for approval`, {
          description: `${formatMoney(value, picked!.currency)} for ${picked!.student}.`,
        })
        setOpen(false)
        setAmount("")
        setReason("")
      },
    )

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
            Someone other than you approves it, then Accounts pays it and marks
            it paid.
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
              Amount ({picked?.currency ?? homeCurrency})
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
                Up to {formatMoney(max, picked.currency)} paid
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
          <Button disabled={!valid || saving} onClick={submit}>
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
