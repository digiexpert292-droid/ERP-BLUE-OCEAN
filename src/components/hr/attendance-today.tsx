"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { LogIn, LogOut, PencilLine } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ChoiceField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { NO_TIME_MARKS, type OfficeHours, type StaffMark } from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import {
  checkIn,
  checkOut,
  correctAttendance,
} from "@/server/modules/hr/actions"
import type { TodayRow, TodayStatus } from "@/server/modules/hr/attendance"

const tone: Record<TodayStatus, StatusTone> = {
  Present: "success",
  Late: "warning",
  "Half day": "warning",
  "On leave": "info",
  Holiday: "info",
  "Not in yet": "neutral",
  Absent: "danger",
}

const marks = ["Present", "Late", "Half day", "Absent", "On leave", "Holiday"]

/** Today's register: people check themselves in and out; HR corrects with a note. */
export function AttendanceToday({
  rows,
  today,
  now,
  canEdit,
  office,
}: {
  rows: TodayRow[]
  today: string
  now: string
  canEdit: boolean
  office: OfficeHours
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [editing, setEditing] = useState<TodayRow | null>(null)
  const [form, setForm] = useState({
    status: "Present",
    in: "",
    out: "",
    note: "",
  })

  function self(kind: "in" | "out") {
    start(async () => {
      const r = kind === "in" ? await checkIn() : await checkOut()
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(
        kind === "in"
          ? `Checked in at ${r.data.time}`
          : `Checked out at ${r.data.time}`,
      )
      router.refresh()
    })
  }

  // Away all day: no times. Late: the arrival time is required.
  const away = NO_TIME_MARKS.includes(form.status as StaffMark)
  const needsArrival = form.status === "Late" && !form.in

  function save() {
    if (!editing) return
    start(async () => {
      const r = await correctAttendance({
        userId: editing.userId,
        date: today,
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
      setEditing(null)
      router.refresh()
    })
  }

  return (
    <Card className="gap-0 py-0">
      <div className="border-b p-4">
        <h2 className="font-semibold">
          Today ·{" "}
          {formatDate(today, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h2>
        <p className="text-sm text-muted-foreground">
          Office hours {office.start}–{office.end} · late after{" "}
          {office.graceMinutes} minutes · now {now}
        </p>
      </div>
      {rows.length ? (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Check-out</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.userId}>
                <TableCell>
                  <PersonCell name={r.name} sub={r.designation} href={r.href} />
                </TableCell>
                <TableCell className="tabular-nums">
                  {r.checkIn ?? "—"}
                  {r.lateBy > office.graceMinutes && (
                    <span className="block text-xs text-warning">
                      {r.lateBy} min late
                    </span>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {r.checkOut ?? "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} tone={tone[r.status]} />
                  {r.leaveNote && (
                    <span className="block text-xs text-muted-foreground">
                      {r.leaveNote}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {r.isSelf && r.status === "Not in yet" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => self("in")}
                    >
                      <LogIn /> Check in
                    </Button>
                  )}
                  {r.isSelf && r.checkIn && !r.checkOut && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => self("out")}
                    >
                      <LogOut /> Check out
                    </Button>
                  )}
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Correct ${r.name}`}
                      onClick={() => {
                        setEditing(r)
                        setForm({
                          status:
                            r.status === "Not in yet" ? "Present" : r.status,
                          in: r.checkIn ?? "",
                          out: r.checkOut ?? "",
                          note: "",
                        })
                      }}
                    >
                      <PencilLine />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No one on HR yet"
            description="Staff and trainers on a monthly salary appear here once they have a login."
          />
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Correct attendance</DialogTitle>
            <DialogDescription>
              {editing?.name} · manual changes are kept in the audit log.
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
            <Button variant="outline" onClick={() => setEditing(null)}>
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
    </Card>
  )
}
