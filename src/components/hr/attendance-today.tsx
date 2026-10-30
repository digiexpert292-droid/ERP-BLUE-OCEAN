"use client"

import { useState } from "react"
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
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { TODAY, formatDate } from "@/lib/time"

export type TodayRow = {
  employeeId: string
  name: string
  designation: string
  checkIn?: string
  checkOut?: string
  status: "Present" | "Late" | "On leave" | "Not in yet" | "Absent"
  lateBy: number
  leaveNote?: string
}

const tone: Record<TodayRow["status"], StatusTone> = {
  Present: "success",
  Late: "warning",
  "On leave": "info",
  "Not in yet": "neutral",
  Absent: "danger",
}

export function AttendanceToday({
  initial,
  now,
}: {
  initial: TodayRow[]
  now: string
}) {
  const [rows, setRows] = useState(initial)
  const [editing, setEditing] = useState<TodayRow | null>(null)
  const [form, setForm] = useState({ in: "", out: "", note: "" })

  function patch(id: string, p: Partial<TodayRow>) {
    setRows((list) =>
      list.map((r) => (r.employeeId === id ? { ...r, ...p } : r)),
    )
  }

  return (
    <Card className="gap-0 py-0">
      <div className="border-b p-4">
        <h2 className="font-semibold">
          Today ·{" "}
          {formatDate(TODAY, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h2>
        <p className="text-sm text-muted-foreground">
          Office hours 09:00–17:00 · late after 09:15 · now {now} PKT
        </p>
      </div>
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
            <TableRow key={r.employeeId}>
              <TableCell>
                <PersonCell name={r.name} sub={r.designation} />
              </TableCell>
              <TableCell className="tabular-nums">
                {r.checkIn ?? "—"}
                {r.lateBy > 0 && (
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
                {r.status === "Not in yet" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      patch(r.employeeId, {
                        checkIn: now,
                        status: "Late",
                        lateBy: 135,
                      })
                      toast.success(`${r.name} checked in at ${now}`)
                    }}
                  >
                    <LogIn /> Check in
                  </Button>
                )}
                {r.checkIn && !r.checkOut && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      patch(r.employeeId, { checkOut: now })
                      toast.success(`${r.name} checked out at ${now}`)
                    }}
                  >
                    <LogOut /> Check out
                  </Button>
                )}
                {r.status !== "On leave" && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Correct ${r.name}`}
                    onClick={() => {
                      setEditing(r)
                      setForm({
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

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Correct attendance</DialogTitle>
            <DialogDescription>
              {editing?.name} · manual changes are kept in the audit log.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="att-in">Check-in</FieldLabel>
              <Input
                id="att-in"
                type="time"
                value={form.in}
                onChange={(e) => setForm({ ...form, in: e.target.value })}
              />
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
                form.note.trim().length < 5 ||
                !form.in ||
                (!!form.out && form.out <= form.in)
              }
              onClick={() => {
                const late = Math.max(
                  0,
                  Number(form.in.slice(0, 2)) * 60 +
                    Number(form.in.slice(3)) -
                    9 * 60,
                )
                patch(editing!.employeeId, {
                  checkIn: form.in,
                  checkOut: form.out || undefined,
                  lateBy: late > 15 ? late : 0,
                  status: late > 15 ? "Late" : "Present",
                })
                toast.success("Attendance corrected")
                setEditing(null)
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
