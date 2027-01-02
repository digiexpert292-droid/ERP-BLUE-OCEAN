"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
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
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ChoiceField } from "@/components/shared/choice-field"
import { NO_TIME_MARKS, type StaffMark } from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import { correctAttendance } from "@/server/modules/hr/actions"

const marks = ["Present", "Late", "Half day", "Absent", "On leave", "Holiday"]

/** HR corrects one person's day, today or earlier; the reason is required. */
export function CorrectDialog({
  person,
  date,
  status,
  checkIn,
  checkOut,
  onClose,
}: {
  person: { userId: string; name: string }
  /** ISO date. */
  date: string
  status: StaffMark
  checkIn?: string
  checkOut?: string
  onClose: () => void
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [form, setForm] = useState({
    status: status as string,
    in: checkIn ?? "",
    out: checkOut ?? "",
    note: "",
  })

  // Away all day: no times. Late: the arrival time is required.
  const away = NO_TIME_MARKS.includes(form.status as StaffMark)
  const needsArrival = form.status === "Late" && !form.in
  const costsPay = form.status === "Absent" || form.status === "Half day"

  function save() {
    start(async () => {
      const r = await correctAttendance({
        userId: person.userId,
        date,
        status: form.status,
        checkIn: away ? "" : form.in,
        checkOut: away ? "" : form.out,
        note: form.note,
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success("Attendance corrected")
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Correct attendance</DialogTitle>
          <DialogDescription>
            {person.name} ·{" "}
            {formatDate(date, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}{" "}
            · manual changes are kept in the audit log.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <ChoiceField
              id="att-status"
              label="Status"
              value={form.status}
              options={marks}
              onChange={(v) => setForm({ ...form, status: v })}
            />
          </div>
          {costsPay && (
            <p className="col-span-2 text-sm text-muted-foreground">
              Payroll deducts{" "}
              {form.status === "Absent" ? "one day" : "half a day"}, unless
              approved leave covers it.
            </p>
          )}
          {away ? (
            <p className="col-span-2 text-sm text-muted-foreground">
              No check-in or check-out for {form.status.toLowerCase()}.
            </p>
          ) : (
            <>
              <Field>
                <FieldLabel htmlFor="att-in">
                  {form.status === "Late" ? "Arrived at" : "Check-in"}
                </FieldLabel>
                <Input
                  id="att-in"
                  type="time"
                  value={form.in}
                  aria-invalid={needsArrival || undefined}
                  onChange={(e) => setForm({ ...form, in: e.target.value })}
                />
                {needsArrival && (
                  <p className="text-xs text-destructive">
                    Enter the arrival time.
                  </p>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="att-out">Check-out</FieldLabel>
                <Input
                  id="att-out"
                  type="time"
                  value={form.out}
                  onChange={(e) => setForm({ ...form, out: e.target.value })}
                />
              </Field>
            </>
          )}
          <Field className="col-span-2">
            <FieldLabel htmlFor="att-note">Reason (required)</FieldLabel>
            <Textarea
              id="att-note"
              rows={2}
              placeholder="e.g. Forgot to check in; arrived 08:55"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={
              busy ||
              form.note.trim().length < 5 ||
              needsArrival ||
              (!away && !!form.in && !!form.out && form.out <= form.in)
            }
            onClick={save}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
