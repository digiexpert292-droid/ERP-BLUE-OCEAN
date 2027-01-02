"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  CalendarClock,
  Lock,
  RotateCcw,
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
import { timesInOrder } from "@/lib/schedule-rules"
import {
  cancelSession,
  rescheduleSession,
  restoreSession,
  saveSessionNotes,
} from "@/server/modules/schedule/actions"

/** Recording link and class notes, added after the class. */
export function ClassRecordPanel({
  sessionId,
  topic,
  recordingUrl,
  notes,
  editable,
  switchedOff,
}: {
  sessionId: string
  topic: string
  recordingUrl: string | null
  notes: string | null
  editable: boolean
  /** The viewer may never change these, so say why the fields are closed. */
  switchedOff?: boolean
}) {
  const router = useRouter()
  const [title, setTitle] = useState(topic)
  const [url, setUrl] = useState(recordingUrl ?? "")
  const [text, setText] = useState(notes ?? "")
  const [dirty, setDirty] = useState(false)
  const [saving, startSaving] = useTransition()

  const save = () =>
    startSaving(async () => {
      const result = await saveSessionNotes({
        sessionId,
        topic: title,
        recordingUrl: url.trim(),
        notes: text,
      })
      if (!result.ok) {
        toast.error(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      setDirty(false)
      toast.success("Class details saved", {
        description: "Visible to the batch.",
      })
      router.refresh()
    })

  return (
    <Card>
      <CardContent className="grid gap-4">
        <h2 className="font-semibold">Recording & notes</h2>
        {switchedOff && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" /> Changing class details is
            switched off for your account.
          </p>
        )}
        <Field>
          <FieldLabel htmlFor="rec-topic">Topic</FieldLabel>
          <Input
            id="rec-topic"
            value={title}
            placeholder="What this class covers"
            disabled={!editable}
            onChange={(e) => {
              setTitle(e.target.value)
              setDirty(true)
            }}
          />
        </Field>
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
            disabled={!dirty || saving}
            onClick={save}
          >
            <Save /> {saving ? "Saving…" : "Save"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

/** Puts a cancelled class back at its old time. */
export function RestoreClassButton({
  sessionId,
  when,
}: {
  sessionId: string
  when: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const restore = () =>
    startSaving(async () => {
      const result = await restoreSession({ sessionId })
      if (!result.ok) return setError(result.error)
      toast.success("Class restored")
      setOpen(false)
      router.refresh()
    })

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
      >
        <RotateCcw /> Restore class
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Restore this class?</DialogTitle>
            <DialogDescription>
              It goes back to {when}. Students and the trainer are told if it is
              still to come.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Back
            </Button>
            <Button disabled={saving} onClick={restore}>
              Restore class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

type SessionActionsProps = {
  sessionId: string
  date: string
  start: string
  end: string
}

/** Reschedule or cancel one class; both need a reason. The server checks clashes. */
export function SessionActions({
  sessionId,
  date,
  start,
  end,
}: SessionActionsProps) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<"reschedule" | "cancel" | null>(null)
  const [newDate, setNewDate] = useState(date)
  const [newStart, setNewStart] = useState(start)
  const [newEnd, setNewEnd] = useState(end)
  const [reason, setReason] = useState("")

  const validTime = timesInOrder(newStart, newEnd)
  const canSave =
    reason.trim().length >= 5 && (mode === "cancel" || (!!newDate && validTime))

  const save = () =>
    startSaving(async () => {
      setError(null)
      const result =
        mode === "cancel"
          ? await cancelSession({ sessionId, reason })
          : await rescheduleSession({
              sessionId,
              date: newDate,
              start: newStart,
              end: newEnd,
              reason,
            })
      if (!result.ok) {
        setError(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      const msg =
        mode === "cancel"
          ? "Class cancelled"
          : `Moved to ${newDate} ${newStart}`
      toast.success(msg)
      setMode(null)
      router.refresh()
    })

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
              The reason is shown on the class. Clashes are checked when you
              save.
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
                </Field>
                <Field>
                  <FieldLabel htmlFor="rs-start">Starts</FieldLabel>
                  <Input
                    id="rs-start"
                    type="time"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="rs-end">Ends</FieldLabel>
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
            {mode === "reschedule" && !validTime && (
              <p className="text-sm text-destructive">
                End time must be after the start time.
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="flex items-start gap-1.5 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMode(null)}>
              Back
            </Button>
            <Button
              variant={mode === "cancel" ? "destructive" : "default"}
              disabled={!canSave || saving}
              onClick={save}
            >
              {mode === "cancel" ? "Cancel class" : "Save new time"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
