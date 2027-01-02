"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Lock, Pencil } from "lucide-react"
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
import {
  SurveyDialog,
  type SurveyValues,
} from "@/components/lms/survey-builder"
import { closeSurvey } from "@/server/modules/engagement/actions"

/** Edit a survey, or close it before its last day. */
export function SurveyActions({
  survey,
  open: isOpen,
  audiences,
}: {
  survey: SurveyValues
  /** Students can still answer it. */
  open: boolean
  audiences: { value: string; label: string }[]
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [editing, setEditing] = useState(false)
  const [closing, setClosing] = useState(false)

  const close = () =>
    start(async () => {
      const r = await closeSurvey({ id: survey.id })
      if (!r.ok) return void toast.error(r.error)
      toast.success("Survey closed")
      setClosing(false)
      router.refresh()
    })

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${survey.title}`}
        onClick={() => setEditing(true)}
      >
        <Pencil />
      </Button>
      {isOpen && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Close ${survey.title}`}
          onClick={() => setClosing(true)}
        >
          <Lock />
        </Button>
      )}
      <SurveyDialog
        open={editing}
        onOpenChange={setEditing}
        audiences={audiences}
        initial={survey}
      />
      <Dialog open={closing} onOpenChange={setClosing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Close this survey now?</DialogTitle>
            <DialogDescription>
              Students can no longer answer {survey.title}. The answers stay.
              Edit it and choose a later close date to open it again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClosing(false)}>
              Cancel
            </Button>
            <Button disabled={pending} onClick={close}>
              Close survey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
