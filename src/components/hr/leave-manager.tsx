"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CalendarPlus, CalendarX2, Check, UserPlus, X } from "lucide-react"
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
import { ChoiceField } from "@/components/shared/choice-field"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { leaveTone } from "@/components/hr/hr-tones"
import {
  LEAVE_TYPES,
  countWorkingDays,
  type LeaveStatus,
  type LeaveType,
} from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import {
  applyLeave,
  cancelLeave,
  decideLeave,
  endLeave,
  recordLeave,
} from "@/server/modules/hr/actions"
import type { LeaveBalance, LeaveRow } from "@/server/modules/hr/leave"

const range = (from: string, to: string) =>
  from === to
    ? formatDate(from, { day: "numeric", month: "short", year: "numeric" })
    : `${formatDate(from, { day: "numeric", month: "short" })} – ${formatDate(to, { day: "numeric", month: "short", year: "numeric" })}`

type View = LeaveStatus | "All"

/**
 * Leave requests. The desk (`canDecide`) approves or rejects; anyone on HR
 * (`balances` set) requests their own leave and cancels it. The desk also
 * enters leave for others (`people`) and ends approved leave. `self` shows
 * only the viewer's own requests (trainer portal).
 */
export function LeaveManager({
  rows,
  balances,
  covers,
  holidays,
  today,
  isTrainer,
  canDecide,
  self,
  people = [],
}: {
  rows: LeaveRow[]
  /** The viewer's own balances; null when they are not on HR. */
  balances: LeaveBalance[] | null
  covers: { id: string; name: string }[]
  holidays: string[]
  today: string
  isTrainer: boolean
  canDecide: boolean
  self?: boolean
  /** People the desk can enter leave for, with the days they have left. */
  people?: {
    id: string
    name: string
    isTrainer: boolean
    left: Record<string, number>
  }[]
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [view, setView] = useState<View>(self || !canDecide ? "All" : "Pending")
  const [layout, setLayout] = useState<RecordView>("list")
  const [open, setOpen] = useState(false)
  const [deciding, setDeciding] = useState<{
    row: LeaveRow
    approve: boolean
  } | null>(null)
  const [note, setNote] = useState("")
  /** The person HR enters leave for; "" means the viewer's own request. */
  const [forId, setForId] = useState("")
  const other = people.find((p) => p.id === forId)
  const [ending, setEnding] = useState<LeaveRow | null>(null)
  const [lastDay, setLastDay] = useState("")
  const [d, setD] = useState({
    type: "Casual" as LeaveType,
    from: today,
    to: today,
    reason: "",
    cover: "",
  })
  const left = (type: LeaveType) => {
    if (other) return other.left[type] ?? 0
    const b = balances?.find((x) => x.type === type)
    return b ? b.left - b.pending : 0
  }
  const days = d.to >= d.from ? countWorkingDays(d.from, d.to, holidays) : 0
  const allowed = d.type === "Unpaid" ? Infinity : left(d.type)
  const shown = rows.filter((r) => view === "All" || r.status === view)
  const valid = days > 0 && d.reason.trim().length >= 3 && days <= allowed

  function done(message: string, close: () => void) {
    toast.success(message)
    close()
    router.refresh()
  }

  function submit() {
    start(async () => {
      const values = {
        type: d.type,
        from: d.from,
        to: d.to,
        reason: d.reason,
        coverUserId: d.cover,
      }
      const r = other
        ? await recordLeave({ ...values, userId: other.id })
        : await applyLeave(values)
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      done(
        other ? `Leave saved for ${other.name}` : "Leave request sent",
        () => {
          setOpen(false)
          setView(other ? "Approved" : "Pending")
          setD({ ...d, reason: "", cover: "" })
        },
      )
    })
  }

  function decide() {
    if (!deciding) return
    start(async () => {
      const r = await decideLeave({
        id: deciding.row.id,
        status: deciding.approve ? "APPROVED" : "REJECTED",
        note: note.trim() || undefined,
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      done(
        `Leave ${deciding.approve ? "approved" : "rejected"}; ${deciding.row.name} is notified`,
        () => {
          setDeciding(null)
          setNote("")
        },
      )
    })
  }

  function end() {
    if (!ending) return
    start(async () => {
      const r = await endLeave({ id: ending.id, lastDay, note: note.trim() })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      done(
        lastDay
          ? `Leave now ends on ${formatDate(lastDay)}`
          : `Leave cancelled for ${ending.name}`,
        () => {
          setEnding(null)
          setNote("")
          setLastDay("")
        },
      )
    })
  }

  function openFor(id: string) {
    setForId(id)
    setD({ ...d, cover: "" })
    setOpen(true)
  }

  function cancel(row: LeaveRow) {
    start(async () => {
      const r = await cancelLeave({ id: row.id })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      done("Leave request cancelled", () => {})
    })
  }

  const canCancel = (r: LeaveRow) =>
    r.isOwn &&
    (r.status === "Pending" || (r.status === "Approved" && r.from > today))

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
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
        <div className="flex gap-2">
          {rows.length > 0 && <ViewToggle view={layout} onChange={setLayout} />}
          {canDecide && !self && people.length > 0 && (
            <Button variant="outline" onClick={() => openFor(people[0]!.id)}>
              <UserPlus /> Enter leave for someone
            </Button>
          )}
          {balances && (
            <Button onClick={() => openFor("")}>
              <CalendarPlus /> Request leave
            </Button>
          )}
        </div>
      </div>
      {shown.length ? (
        <ul
          className={
            layout === "grid"
              ? "grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3"
              : "divide-y"
          }
        >
          {shown.map((r) => (
            <li
              key={r.id}
              className={
                layout === "grid"
                  ? "grid content-between gap-3 rounded-xl border p-4"
                  : "grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center"
              }
            >
              <div
                className={
                  layout === "grid"
                    ? "grid gap-2"
                    : "grid gap-2 sm:grid-cols-[220px_1fr] sm:items-start"
                }
              >
                {self ? (
                  <p className="font-medium">{range(r.from, r.to)}</p>
                ) : (
                  <PersonCell name={r.name} sub={r.designation} />
                )}
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {r.type} · {r.days} day{r.days === 1 ? "" : "s"}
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
                    asked {formatDate(r.requested)}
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
              <div className="flex gap-2">
                {canCancel(r) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => cancel(r)}
                  >
                    Cancel request
                  </Button>
                )}
                {canDecide && !self && !r.isOwn && r.status === "Approved" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setNote("")
                      setLastDay("")
                      setEnding(r)
                    }}
                  >
                    <CalendarX2 /> End or cancel
                  </Button>
                )}
                {canDecide && !self && r.isOwn && r.status === "Pending" && (
                  <p className="self-center text-xs text-muted-foreground">
                    Someone else must decide your own leave.
                  </p>
                )}
                {canDecide && !self && !r.isOwn && r.status === "Pending" && (
                  <>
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
                  </>
                )}
              </div>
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
              {other ? "Enter leave for someone" : "Request leave"}
            </DialogTitle>
            <DialogDescription>
              Sundays and holidays are not counted.
              {other
                ? " It is saved as approved and they are notified."
                : isTrainer && " Trainers can name who covers their classes."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {other && (
              <div className="sm:col-span-2">
                <ChoiceField
                  id="lv-person"
                  label="Person"
                  value={forId}
                  options={people.map((p) => ({ value: p.id, label: p.name }))}
                  onChange={(id) => openFor(id)}
                />
              </div>
            )}
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="lv-type">Type</FieldLabel>
              <Select
                value={d.type}
                items={LEAVE_TYPES.map((t) => ({ value: t, label: t }))}
                onValueChange={(v) => v && setD({ ...d, type: v as LeaveType })}
              >
                <SelectTrigger id="lv-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                      {t !== "Unpaid" && ` · ${left(t)} left`}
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
                days > allowed
                  ? "text-sm text-destructive sm:col-span-2"
                  : "text-sm text-muted-foreground sm:col-span-2"
              }
            >
              {days} working day{days === 1 ? "" : "s"}
              {days > allowed &&
                ` — only ${allowed} ${d.type.toLowerCase()} days left; choose Unpaid for the rest`}
            </p>
            {(other ? other.isTrainer : isTrainer) && covers.length > 0 && (
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="lv-cover">
                  Class cover (optional)
                </FieldLabel>
                <Select
                  value={d.cover}
                  items={covers
                    .filter((t) => t.id !== forId)
                    .map((t) => ({ value: t.id, label: t.name }))}
                  onValueChange={(v) => v && setD({ ...d, cover: v })}
                >
                  <SelectTrigger id="lv-cover" className="w-full">
                    <SelectValue placeholder="Who takes your classes?" />
                  </SelectTrigger>
                  <SelectContent>
                    {covers
                      .filter((t) => t.id !== forId)
                      .map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  The coordinator arranges the timetable change.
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
            <Button disabled={!valid || busy} onClick={submit}>
              {other ? "Save leave" : "Send request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ending} onOpenChange={(o) => !o && setEnding(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>End or cancel leave for {ending?.name}</DialogTitle>
            <DialogDescription>
              {ending && `${ending.type} · ${range(ending.from, ending.to)}. `}
              Unused days go back to their balance, and they are notified.
            </DialogDescription>
          </DialogHeader>
          {ending && ending.from < ending.to && (
            <Field>
              <FieldLabel htmlFor="lv-last">
                Last day they are really away (optional)
              </FieldLabel>
              <Input
                id="lv-last"
                type="date"
                min={ending.from}
                max={ending.to}
                value={lastDay}
                onChange={(e) => setLastDay(e.target.value)}
              />
              <FieldDescription>
                Leave empty to cancel the whole leave.
              </FieldDescription>
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="lv-end-note">Reason (required)</FieldLabel>
            <Textarea
              id="lv-end-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnding(null)}>
              Close
            </Button>
            <Button
              variant={lastDay ? "default" : "destructive"}
              disabled={busy || note.trim().length < 5}
              onClick={end}
            >
              {lastDay ? "End leave early" : "Cancel whole leave"}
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
              disabled={busy || (!deciding?.approve && note.trim().length < 5)}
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
