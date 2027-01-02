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
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { cancelEvent } from "@/server/modules/comms/actions"

/** Calls an event off with a reason; everyone invited is told. */
export function CancelEvent({ id }: { id: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [saving, startSaving] = useTransition()

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Ban /> Cancel event
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this event?</DialogTitle>
            <DialogDescription>
              Everyone invited is told why. The answers are kept, and it cannot
              be turned on again.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="cancel-reason">Reason</FieldLabel>
            <Textarea
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              disabled={saving || reason.trim().length < 3}
              onClick={() =>
                startSaving(async () => {
                  const r = await cancelEvent({ id, reason })
                  if (!r.ok) {
                    toast.error(r.error)
                    return
                  }
                  toast.success("Event cancelled; everyone invited is told")
                  setOpen(false)
                  router.refresh()
                })
              }
            >
              Cancel event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
