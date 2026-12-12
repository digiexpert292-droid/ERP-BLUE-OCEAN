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
import { cancelExam } from "@/server/modules/exams/actions"

/** Cancels an exam with a reason; the unit can then be scheduled again. */
export function CancelExam({ id }: { id: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [saving, startSaving] = useTransition()

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Ban /> Cancel exam
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this exam?</DialogTitle>
            <DialogDescription>
              The unit can be scheduled again afterwards.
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
              disabled={saving || reason.trim().length < 5}
              onClick={() =>
                startSaving(async () => {
                  const r = await cancelExam({ id, reason })
                  if (!r.ok) {
                    toast.error(r.error)
                    return
                  }
                  toast.success(`${r.data.title} cancelled`)
                  setOpen(false)
                  router.refresh()
                })
              }
            >
              Cancel exam
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
