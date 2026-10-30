"use client"

import { useState } from "react"
import { CalendarPlus, Check, X } from "lucide-react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { countWorkingDays } from "@/lib/hr-rules"
import type { LeaveRequest, LeaveStatus, LeaveType } from "@/lib/mock/hr"
import { TODAY, formatDate } from "@/lib/time"

export const leaveTone: Record<LeaveStatus, StatusTone> = {
  Pending: "warning",
  Approved: "success",
  Rejected: "danger",
}

const types: LeaveType[] = ["Annual", "Casual", "Sick", "Unpaid"]
const ME = "Ayesha Khan"

export type LeaveRow = LeaveRequest & {
  name: string
  designation: string
  isTrainer: boolean
  /** Days left per type, before this request. */
  balance: Record<string, number>
}

const range = (from: string, to: string) =>
  from === to
    ? formatDate(from, { day: "numeric", month: "short", year: "numeric" })
    : `${formatDate(from, { day: "numeric", month: "short" })} – ${formatDate(to, { day: "numeric", month: "short", year: "numeric" })}`

/** Admin view: decide on requests, or file one for someone. `self` limits it to one person (trainer portal). */
export function LeaveManager({
  initial,
  people,
  trainers,
  holidays,
  self,
}: {
  initial: LeaveRow[]
  people: {
    id: string
    name: string
    designation: string
    isTrainer: boolean
    balance: Record<string, number>
  }[]
  trainers: string[]
  /** Public holiday dates, not counted as leave days. */
  holidays: string[]
  self?: string
}) {
  const [rows, setRows] = useState(initial)
  const [view, setView] = useState<LeaveStatus | "All">(
    self ? "All" : "Pending",
  )
  const [open, setOpen] = useState(false)
  const [deciding, setDeciding] = useState<{
    row: LeaveRow
    approve: boolean
  } | null>(null)
  const [note, setNote] = useState("")
  const [d, setD] = useState({
    employeeId: self ?? people[0]!.id,
    type: "Casual" as LeaveType,
    from: TODAY,
    to: TODAY,
    reason: "",
    cover: "",
  })
  const person = people.find((p) => p.id === d.employeeId)!
  const days = d.to >= d.from ? countWorkingDays(d.from, d.to, holidays) : 0
  const left = d.type === "Unpaid" ? Infinity : (person.balance[d.type] ?? 0)
  const shown = rows.filter((r) => view === "All" || r.status === view)
  const valid =
    days > 0 &&
    d.reason.trim().length >= 3 &&
    days <= left &&
    (!person.isTrainer || !!d.cover)

  function submit() {
    setRows((list) => [
      {
        id: `LV-${101 + list.length + 20}`,
        employeeId: person.id,
        name: person.name,
        designation: person.designation,
        isTrainer: person.isTrainer,
        balance: person.balance,
        type: d.type,
        from: d.from,
        to: d.to,
        days,
        reason: d.reason.trim(),
        cover: d.cover || undefined,
        requested: TODAY,
        status: "Pending",
      },
      ...list,
    ])
    setView("Pending")
    setOpen(false)
    toast.success("Leave request sent", {
      description: self
        ? "The coordinator will reply here and by email. (Demo)"
        : `${person.name} · ${days} day${days > 1 ? "s" : ""}. (Demo)`,
    })
  }

  function decide() {
    if (!deciding) return
    const status: LeaveStatus = deciding.approve ? "Approved" : "Rejected"
    setRows((list) =>
      list.map((r) =>
        r.id === deciding.row.id
          ? { ...r, status, decidedBy: ME, note: note.trim() || undefined }
          : r,
      ),
    )
    toast.success(`Leave ${status.toLowerCase()}`, {
      description: deciding.approve
        ? `${deciding.row.name} is notified${deciding.row.cover ? `; ${deciding.row.cover} gets the class cover in the timetable` : ""}. (Demo)`
        : `${deciding.row.name} is notified with your note. (Demo)`,
    })
    setDeciding(null)
    setNote("")
  }

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            {(["Pending", "Approved", "Rejected", "All"] as const).map((v) => (
              <TabsTrigger key={v} value={v}>
                {v} (
                {v === "All"
                  ? rows.length
                  : rows.filter((r) => r.status === v).length}
                )
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Button onClick={() => setOpen(true)}>
          <CalendarPlus /> {self ? "Request leave" : "New request"}
        </Button>
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((r) => (
            <li
              key={r.id}
              className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="grid gap-2 sm:grid-cols-[220px_1fr] sm:items-start">
                {self ? (
                  <p className="font-medium">{range(r.from, r.to)}</p>
                ) : (
                  <PersonCell name={r.name} sub={r.designation} />
                )}
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {r.type} · {r.days} day{r.days > 1 ? "s" : ""}
                    </span>
                    <StatusBadge status={r.status} tone={leaveTone[r.status]} />
                  </div>
                  {!self && (
                    <p className="text-muted-foreground">
                      {range(r.from, r.to)}
                    </p>
                  )}
                  <p className="text-muted-foreground">{r.reason}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.id} · asked {formatDate(r.requested)}
                    {r.cover && ` · cover: ${r.cover}`}
                    {r.status === "Pending" &&
                      r.type !== "Unpaid" &&
                      ` · ${r.balance[r.type] ?? 0} ${r.type.toLowerCase()} days left`}
                    {r.decidedBy &&
                      ` · ${r.status.toLowerCase()} by ${r.decidedBy}`}
                    {r.note && ` — “${r.note}”`}
                  </p>
                </div>
              </div>
              {!self && r.status === "Pending" && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDeciding({ row: r, approve: false })}
                  >
                    <X /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setDeciding({ row: r, approve: true })}
                  >
                    <Check /> Approve
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState title="No leave requests here" />
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {self ? "Request leave" : "New leave request"}
            </DialogTitle>
            <DialogDescription>
              Sundays and public holidays are not counted.
              {person.isTrainer && " Trainers name who covers their classes."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {!self && (
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="lv-person">Person</FieldLabel>
                <Select
                  value={d.employeeId}
                  items={people.map((p) => ({ value: p.id, label: p.name }))}
                  onValueChange={(v) =>
                    v && setD({ ...d, employeeId: v, cover: "" })
                  }
                >
                  <SelectTrigger id="lv-person" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {people.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="lv-type">Type</FieldLabel>
              <Select
                value={d.type}
                items={types.map((t) => ({ value: t, label: t }))}
                onValueChange={(v) => v && setD({ ...d, type: v as LeaveType })}
              >
                <SelectTrigger id="lv-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {types.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                      {t !== "Unpaid" && ` · ${person.balance[t] ?? 0} left`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="lv-from">From</FieldLabel>
              <Input
                id="lv-from"
                type="date"
                value={d.from}
                onChange={(e) =>
                  setD({
                    ...d,
                    from: e.target.value,
                    to: d.to < e.target.value ? e.target.value : d.to,
                  })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="lv-to">To</FieldLabel>
              <Input
                id="lv-to"
                type="date"
                min={d.from}
                value={d.to}
                onChange={(e) => setD({ ...d, to: e.target.value })}
              />
            </Field>
            <p
              className={
                days > left
                  ? "text-sm text-destructive sm:col-span-2"
                  : "text-sm text-muted-foreground sm:col-span-2"
              }
            >
              {days} working day{days === 1 ? "" : "s"}
              {days > left &&
                ` — only ${left} ${d.type.toLowerCase()} days left; choose Unpaid for the rest`}
            </p>
            {person.isTrainer && (
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="lv-cover">Class cover</FieldLabel>
                <Select
                  value={d.cover}
                  items={trainers
                    .filter((t) => t !== person.name)
                    .map((t) => ({ value: t, label: t }))}
                  onValueChange={(v) => v && setD({ ...d, cover: v })}
                >
                  <SelectTrigger id="lv-cover" className="w-full">
                    <SelectValue placeholder="Who takes your classes?" />
                  </SelectTrigger>
                  <SelectContent>
                    {trainers
                      .filter((t) => t !== person.name)
                      .map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  They are asked to confirm before approval.
                </FieldDescription>
              </Field>
            )}
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="lv-reason">Reason</FieldLabel>
              <Textarea
                id="lv-reason"
                rows={2}
                value={d.reason}
                onChange={(e) => setD({ ...d, reason: e.target.value })}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={submit}>
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deciding} onOpenChange={(o) => !o && setDeciding(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {deciding?.approve ? "Approve" : "Reject"} leave for{" "}
              {deciding?.row.name}
            </DialogTitle>
            <DialogDescription>
              {deciding &&
                `${deciding.row.type} · ${range(deciding.row.from, deciding.row.to)}`}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="lv-note">
              Note {deciding?.approve ? "(optional)" : "(required)"}
            </FieldLabel>
            <Textarea
              id="lv-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeciding(null)}>
              Cancel
            </Button>
            <Button
              variant={deciding?.approve ? "default" : "destructive"}
              disabled={!deciding?.approve && note.trim().length < 5}
              onClick={decide}
            >
              {deciding?.approve ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
