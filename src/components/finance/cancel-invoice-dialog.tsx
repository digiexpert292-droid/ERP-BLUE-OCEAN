"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Ban } from "lucide-react"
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { cancelInvoice } from "@/server/modules/fees/actions"

/** Cancels an invoice that has nothing paid on it, with a reason for the record. */
export function CancelInvoiceDialog({
  invoiceId,
  number,
}: {
  invoiceId: string
  number: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [saving, startSaving] = useTransition()

  const submit = () =>
    startSaving(async () => {
      const result = await cancelInvoice({ invoiceId, reason })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Invoice ${result.data.number} cancelled`)
      setOpen(false)
      setReason("")
      router.refresh()
    })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Ban /> Cancel invoice
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel {number}?</DialogTitle>
          <DialogDescription>
            The invoice stays on record as Cancelled and nothing is owed on it.
            An invoice with money paid cannot be cancelled.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="cancel-reason">Reason</FieldLabel>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Enrolled in the wrong batch"
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep invoice
          </Button>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 3 || saving}
            onClick={submit}
          >
            Cancel invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
