"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Undo2 } from "lucide-react"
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
import { voidReceipt } from "@/server/modules/fees/actions"

/** Voids a receipt, taking its money back off the instalments, with a reason. */
export function VoidReceiptDialog({
  paymentId,
  number,
}: {
  paymentId: string
  number: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [saving, startSaving] = useTransition()

  const submit = () =>
    startSaving(async () => {
      const result = await voidReceipt({ paymentId, reason })
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success(`Receipt ${result.data.receipt} voided`)
      setOpen(false)
      setReason("")
      router.refresh()
    })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Undo2 /> Void receipt
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Void {number}?</DialogTitle>
          <DialogDescription>
            The receipt stays on record as Void and its amount goes back onto
            the invoice as owed. Use this for a payment recorded by mistake.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="void-reason">Reason</FieldLabel>
          <Textarea
            id="void-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Recorded on the wrong invoice"
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep receipt
          </Button>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 3 || saving}
            onClick={submit}
          >
            Void receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
