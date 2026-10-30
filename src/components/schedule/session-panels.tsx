"use client"

import { useState } from "react"
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Save,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { findClashes, weekdays, type Slot } from "@/lib/mock/schedule"
import { minutes, weekdayIndex } from "@/lib/time"
import { cn } from "@/lib/utils"

/** Recording link and class notes, added after the class. */
export function ClassRecordPanel({
  recordingUrl,
  notes,
  editable,
}: {
  recordingUrl?: string
  notes?: string
  editable: boolean
}) {
  const [url, setUrl] = useState(recordingUrl ?? "")
  const [text, setText] = useState(notes ?? "")
  const [dirty, setDirty] = useState(false)

  return (
    <Card>
      <CardContent className="grid gap-4">
        <h2 className="font-semibold">Recording & notes</h2>
        <Field>
          <FieldLabel htmlFor="rec-url">Recording link</FieldLabel>
          <Input
            id="rec-url"
            type="url"
            value={url}
            placeholder="https://drive.google.com/…"
            disabled={!editable}
            onChange={(e) => {
              setUrl(e.target.value)
              setDirty(true)
            }}
          />
          <FieldDescription>
            Students see it under this class in their portal.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="rec-notes">Class notes</FieldLabel>
          <Textarea
            id="rec-notes"
            value={text}
            placeholder="What was covered, homework, reminders…"
            disabled={!editable}
            onChange={(e) => {
              setText(e.target.value)
              setDirty(true)
            }}
          />
        </Field>
        {editable && (
          <Button
            className="justify-self-end"
            disabled={!dirty}
            onClick={() => {
              setDirty(false)
              toast.success("Recording and notes saved", {
                description: "Visible to the batch. (Demo)",
              })
            }}
          >
            <Save /> Save
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

type SessionActionsProps = {
  sessionId: string
  batchId: string
  date: string
  start: string
  end: string
  roomId: string
  trainerIds: string[]
  slots: Slot[]
}

/** Reschedule or cancel one class; both need a reason and notify the batch. */
export function SessionActions({
  batchId,
  date,
  start,
  end,
  roomId,
  trainerIds,
  slots,
}: SessionActionsProps) {
  const [mode, setMode] = useState<"reschedule" | "cancel" | null>(null)
  const [newDate, setNewDate] = useState(date)
  const [newStart, setNewStart] = useState(start)
  const [newEnd, setNewEnd] = useState(end)
  const [reason, setReason] = useState("")
  const [done, setDone] = useState<string | null>(null)

  const day = weekdays[weekdayIndex(newDate)]
  const validTime = minutes(newEnd) > minutes(newStart)
  // The class keeps its weekly slot, so it only clashes with other batches' slots.
  const clashes =
    mode === "reschedule" && day && validTime
      ? findClashes(
          { batchId, day, start: newStart, end: newEnd, roomId, trainerIds },
          slots.filter((s) => s.batchId !== batchId),
        )
      : []
  const canSave =
    reason.trim().length >= 5 &&
    (mode === "cancel" || (!!day && validTime && clashes.length === 0))

  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-3 py-1.5 text-sm font-medium text-success">
        <CheckCircle2 className="size-4" /> {done}
      </span>
    )
  }

  return (
    <>
      <Button variant="outline" onClick={() => setMode("reschedule")}>
        <CalendarClock /> Reschedule
      </Button>
      <Button
        variant="outline"
        className="text-destructive"
        onClick={() => setMode("cancel")}
      >
        <XCircle /> Cancel class
      </Button>

      <Dialog open={!!mode} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === "cancel"
                ? "Cancel this class"
                : "Reschedule this class"}
            </DialogTitle>
            <DialogDescription>
              Students{mode === "cancel" ? "" : " and the trainer"} are notified
              automatically with your reason.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {mode === "reschedule" && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field className="sm:col-span-3">
                  <FieldLabel htmlFor="rs-date">New date</FieldLabel>
                  <Input
                    id="rs-date"
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                  />
                  {!day && (
                    <FieldDescription className="text-destructive">
                      No classes on Sundays.
                    </FieldDescription>
                  )}
                </Field>
                <Field>
                  <FieldLabel htmlFor="rs-start">Starts (PKT)</FieldLabel>
                  <Input
                    id="rs-start"
                    type="time"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="rs-end">Ends (PKT)</FieldLabel>
                  <Input
                    id="rs-end"
                    type="time"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    aria-invalid={!validTime}
                  />
                </Field>
              </div>
            )}
            <Field>
              <FieldLabel htmlFor="rs-reason">Reason</FieldLabel>
              <Textarea
                id="rs-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  mode === "cancel"
                    ? "e.g. Trainer unwell"
                    : "e.g. Room needed for the mock exam"
                }
              />
            </Field>
            {mode === "reschedule" && day && validTime && (
              <p
                role="status"
                className={cn(
                  "flex items-start gap-1.5 rounded-lg p-3 text-sm",
                  clashes.length
                    ? "bg-destructive/10 text-destructive"
                    : "bg-success/10 text-success",
                )}
              >
                {clashes.length ? (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                )}
                {clashes.length
                  ? clashes.map((c) => c.detail).join(" · ")
                  : "No clashes at the new time."}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMode(null)}>
              Back
            </Button>
            <Button
              variant={mode === "cancel" ? "destructive" : "default"}
              disabled={!canSave}
              onClick={() => {
                const msg =
                  mode === "cancel"
                    ? "Class cancelled"
                    : `Moved to ${newDate} ${newStart}`
                toast.success(msg, {
                  description: "Notification sent to the batch. (Demo)",
                })
                setDone(msg)
                setMode(null)
              }}
            >
              {mode === "cancel" ? "Cancel class" : "Save new time"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
