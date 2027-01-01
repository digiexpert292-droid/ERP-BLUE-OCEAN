"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, CheckCircle2, Plus, Video } from "lucide-react"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTimeZone } from "@/components/layout/time-zone-select"
import {
  findClashes,
  timesInOrder,
  weekdays as allWeekdays,
  type SlotLike,
  type Weekday,
} from "@/lib/schedule-rules"
import {
  addDays,
  campusToday,
  formatDate,
  minutes,
  startOfWeek,
  zonedTime,
} from "@/lib/time"
import { createSlot, deleteSlot } from "@/server/modules/schedule/actions"
import type {
  SlotDetails,
  SlotView,
  TimetableChoices,
} from "@/server/modules/schedule/slots"
import { cn } from "@/lib/utils"

type Slot = SlotView & { details: SlotDetails }
export type BatchInfo = TimetableChoices["batches"][number]
type Option = { value: string; label: string }
type RoomOption = TimetableChoices["rooms"][number]

type View = "batch" | "trainer" | "room"

const palette = [
  "bg-wave-100 text-navy-800 ring-wave-200 dark:bg-wave-400/15 dark:text-wave-200 dark:ring-wave-400/30",
  "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/25",
  "bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/25",
  "bg-violet-50 text-violet-900 ring-violet-200 dark:bg-violet-400/10 dark:text-violet-200 dark:ring-violet-400/25",
  "bg-rose-50 text-rose-900 ring-rose-200 dark:bg-rose-400/10 dark:text-rose-200 dark:ring-rose-400/25",
  "bg-sky-50 text-sky-900 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-200 dark:ring-sky-400/25",
  "bg-teal-50 text-teal-900 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-200 dark:ring-teal-400/25",
  "bg-orange-50 text-orange-900 ring-orange-200 dark:bg-orange-400/10 dark:text-orange-200 dark:ring-orange-400/25",
]

const HOUR_PX = 56

type TimetableGridProps = {
  /** Already limited to what the viewer may see (server side). */
  slots: Slot[]
  batches: BatchInfo[]
  trainers: Option[]
  rooms: RoomOption[]
  /** Admin view: filter switcher and "Add class slot" with clash check. */
  editable?: boolean
  /** The viewer may open batch pages, so the class box links to them. */
  canOpenBatch?: boolean
}

export function TimetableGrid({
  slots,
  batches,
  trainers,
  rooms,
  editable,
  canOpenBatch,
}: TimetableGridProps) {
  const zone = useTimeZone()
  const router = useRouter()
  const [removing, startRemoving] = useTransition()
  const [view, setView] = useState<View>("batch")
  const [filter, setFilter] = useState<string>("all")
  const [selected, setSelected] = useState<Slot | null>(null)
  const [adding, setAdding] = useState(false)
  const [showClashes, setShowClashes] = useState(false)

  const batchMap = useMemo(
    () => new Map(batches.map((b) => [b.id, b])),
    [batches],
  )
  // Colour and first line follow the chosen view, so the same trainer (or
  // room) is easy to follow across batches.
  const colorOf = (s: Slot) => {
    const i =
      view === "trainer"
        ? trainers.findIndex((t) => t.value === s.trainerIds[0])
        : view === "room"
          ? rooms.findIndex((r) => r.value === s.roomId)
          : batches.findIndex((b) => b.id === s.batchId)
    return palette[Math.max(0, i) % palette.length]!
  }
  const titleOf = (s: Slot) =>
    view === "trainer"
      ? s.trainers.join(", ") || "No trainer"
      : view === "room"
        ? s.room
        : s.batch
  const today = campusToday()
  const weekStart = startOfWeek(today)
  const dateOf = (day: Weekday) => addDays(weekStart, allWeekdays.indexOf(day))

  const visible = slots.filter((s) => {
    if (filter === "all") return true
    if (view === "batch") return s.batchId === filter
    if (view === "trainer") return s.trainerIds.includes(filter)
    return s.roomId === filter
  })

  // Visible hour range in campus time.
  const local = (s: Slot, t: string) =>
    minutes(zonedTime(dateOf(s.day), t, zone))
  const starts = visible.map((s) => local(s, s.start))
  const ends = visible.map((s) => local(s, s.end))
  const firstHour = Math.min(8, ...starts.map((m) => Math.floor(m / 60)))
  const lastHour = Math.max(19, ...ends.map((m) => Math.ceil(m / 60)))
  const hours = Array.from(
    { length: lastHour - firstHour },
    (_, i) => firstHour + i,
  )

  // Saved slots should never clash; this flags any that do (e.g. a batch's
  // room changed after its classes were set). Each pair is counted once.
  const clashing = slots.flatMap((a) =>
    slots.flatMap((b) => {
      const kinds = a.id < b.id ? findClashes(a, [b]).map((c) => c.kind) : []
      if (!kinds.length) return []
      const shared = a.trainers.filter((_, i) =>
        b.trainerIds.includes(a.trainerIds[i]!),
      )
      const reasons = kinds.map((k) =>
        k === "Trainer"
          ? `Same trainer: ${shared.join(", ")}`
          : k === "Room"
            ? `Same room: ${a.room}`
            : `Same batch: ${a.batch}`,
      )
      return [{ a, b, reasons }]
    }),
  )
  const clashIds = new Set(clashing.flatMap((c) => [c.a.id, c.b.id]))
  const clashPairs = clashing.length
  // Sunday shows only when a class meets on it.
  const weekdays = visible.some((s) => s.day === "Sun")
    ? allWeekdays
    : allWeekdays.filter((d) => d !== "Sun")

  const filterOptions: Option[] =
    view === "batch"
      ? batches.map((b) => ({ value: b.id, label: b.code }))
      : view === "trainer"
        ? trainers
        : rooms
  const filterItems = [
    {
      value: "all",
      label:
        view === "batch"
          ? "All batches"
          : view === "trainer"
            ? "All trainers"
            : "All rooms",
    },
    ...filterOptions,
  ]

  return (
    <div className="grid gap-4">
      {editable && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Tabs
            value={view}
            onValueChange={(v) => {
              setView(v as View)
              setFilter("all")
            }}
          >
            <TabsList>
              <TabsTrigger value="batch" className="px-3">
                By batch
              </TabsTrigger>
              <TabsTrigger value="trainer" className="px-3">
                By trainer
              </TabsTrigger>
              <TabsTrigger value="room" className="px-3">
                By room
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Select
            value={filter}
            items={filterItems}
            onValueChange={(v) => setFilter(v ?? "all")}
          >
            <SelectTrigger className="h-9 min-w-52" aria-label="Filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filterItems.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            type="button"
            disabled={!clashPairs}
            onClick={() => setShowClashes(true)}
            className={cn(
              "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
              clashPairs
                ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                : "bg-success/10 text-success",
            )}
          >
            {clashPairs ? (
              <AlertTriangle className="size-3.5" />
            ) : (
              <CheckCircle2 className="size-3.5" />
            )}
            {clashPairs
              ? `${clashPairs} clash${clashPairs > 1 ? "es" : ""} · See why`
              : "No clashes"}
          </button>
          <Button className="lg:ml-auto" onClick={() => setAdding(true)}>
            <Plus /> Add class slot
          </Button>
        </div>
      )}

      <Card className="gap-0 overflow-x-auto p-0">
        <div
          className="grid min-w-[760px]"
          style={{
            gridTemplateColumns: `56px repeat(${weekdays.length}, 1fr)`,
          }}
        >
          <div className="border-b bg-muted/50" />
          {weekdays.map((d) => {
            const date = dateOf(d)
            const isToday = date === today
            return (
              <div
                key={d}
                className={cn(
                  "border-b border-l bg-muted/50 px-2 py-2 text-center",
                  isToday && "bg-wave-100 dark:bg-wave-400/15",
                )}
              >
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {d}
                </p>
                <p
                  className={cn(
                    "text-sm font-medium",
                    isToday && "text-ocean-600 dark:text-wave-400",
                  )}
                >
                  {Number(date.slice(8))}
                </p>
              </div>
            )
          })}

          <div className="relative">
            {hours.map((h) => (
              <div
                key={h}
                style={{ height: HOUR_PX }}
                className="pr-2 text-right text-[11px] text-muted-foreground tabular-nums"
              >
                <span className="inline-block -translate-y-2">
                  {String(h).padStart(2, "0")}:00
                </span>
              </div>
            ))}
          </div>

          {weekdays.map((d) => (
            <div
              key={d}
              className="relative border-l"
              style={{ height: hours.length * HOUR_PX }}
            >
              {hours.map((h) => (
                <div
                  key={h}
                  style={{ top: (h - firstHour) * HOUR_PX }}
                  className="absolute inset-x-0 border-t border-dashed border-border/70"
                />
              ))}
              {layoutLanes(visible.filter((s) => s.day === d)).map(
                ({ slot: s, lane, lanes }) => {
                  const b = batchMap.get(s.batchId)
                  const top =
                    ((local(s, s.start) - firstHour * 60) / 60) * HOUR_PX
                  const height =
                    ((local(s, s.end) - local(s, s.start)) / 60) * HOUR_PX
                  const clash = clashIds.has(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelected(s)}
                      style={{
                        top: top + 2,
                        height: height - 4,
                        left: `calc(${(lane / lanes) * 100}% + 3px)`,
                        width: `calc(${100 / lanes}% - 6px)`,
                      }}
                      className={cn(
                        "absolute overflow-hidden rounded-lg px-2 py-1.5 text-left text-xs ring-1 transition-shadow hover:shadow-md",
                        colorOf(s),
                        clash && "ring-2 ring-destructive",
                      )}
                    >
                      <p className="font-semibold tabular-nums">
                        {zonedTime(dateOf(d), s.start, zone)}–
                        {zonedTime(dateOf(d), s.end, zone)}
                      </p>
                      <p className="truncate font-medium">{titleOf(s)}</p>
                      {height > 70 && (
                        <p className="truncate opacity-75">
                          {view === "batch" ? s.room : s.batch}
                        </p>
                      )}
                      {(s.roomOnline || b?.online) && height > 90 && (
                        <p className="mt-0.5 inline-flex items-center gap-1 opacity-75">
                          <Video className="size-3" /> Online
                        </p>
                      )}
                    </button>
                  )
                },
              )}
            </div>
          ))}
        </div>
      </Card>

      <Dialog open={showClashes} onOpenChange={setShowClashes}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Classes that clash</DialogTitle>
            <DialogDescription>
              These classes meet at the same time but share a trainer, room or
              batch. Remove one slot and add it again at another time, or change
              the batch&apos;s trainer or room.
            </DialogDescription>
          </DialogHeader>
          <ul className="grid gap-3">
            {clashing.map(({ a, b, reasons }) => (
              <li
                key={`${a.id}-${b.id}`}
                className="grid gap-2 rounded-xl border p-3 text-sm"
              >
                <p className="font-medium text-destructive">
                  {reasons.join(" · ")}
                </p>
                {[a, b].map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>
                      {s.batch} · {s.day}{" "}
                      {zonedTime(dateOf(s.day), s.start, zone)}–
                      {zonedTime(dateOf(s.day), s.end, zone)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setShowClashes(false)
                        setSelected(s)
                      }}
                    >
                      Open
                    </Button>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.batch}</DialogTitle>
                <DialogDescription>{selected.course}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[100px_1fr] gap-y-2 text-sm">
                <dt className="text-muted-foreground">When</dt>
                <dd>
                  Every {selected.day},{" "}
                  {zonedTime(dateOf(selected.day), selected.start, zone)}–
                  {zonedTime(dateOf(selected.day), selected.end, zone)}
                </dd>
                <dt className="text-muted-foreground">Room</dt>
                <dd>
                  {[selected.room, selected.details.location]
                    .filter(Boolean)
                    .join(" · ")}
                  {selected.roomOnline && " (online)"}
                </dd>
                <dt className="text-muted-foreground">Trainer</dt>
                <dd>
                  {selected.trainers
                    .map((t, i) =>
                      selected.trainers.length > 1
                        ? `${t} (${i === 0 ? "main" : "co-trainer"})`
                        : t,
                    )
                    .join(", ") || (
                    <span className="text-destructive">Not assigned</span>
                  )}
                </dd>
                {selected.details.students !== null && (
                  <>
                    <dt className="text-muted-foreground">Students</dt>
                    <dd>
                      {selected.details.students} of {selected.details.capacity}{" "}
                      seats
                    </dd>
                  </>
                )}
                <dt className="text-muted-foreground">Study mode</dt>
                <dd>{selected.details.mode}</dd>
                <dt className="text-muted-foreground">Intake</dt>
                <dd>{selected.details.intake}</dd>
                <dt className="text-muted-foreground">Batch dates</dt>
                <dd>
                  {formatDate(selected.details.from)} –{" "}
                  {formatDate(selected.details.to)}
                </dd>
                <dt className="text-muted-foreground">Next class</dt>
                <dd>
                  {selected.details.next
                    ? `${formatDate(selected.details.next.date)}, ${zonedTime(selected.details.next.date, selected.details.next.start, zone)}–${zonedTime(selected.details.next.date, selected.details.next.end, zone)}`
                    : "None left"}
                </dd>
                <dt className="text-muted-foreground">Classes left</dt>
                <dd>{selected.details.upcoming}</dd>
              </dl>
              {(editable || canOpenBatch) && (
                <DialogFooter>
                  {canOpenBatch && (
                    <Button
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link href={`/admin/batches/${selected.batchId}`} />
                      }
                    >
                      Open batch
                    </Button>
                  )}
                  {editable && (
                    <Button
                      variant="outline"
                      disabled={removing}
                      onClick={() =>
                        startRemoving(async () => {
                          const result = await deleteSlot({
                            slotId: selected.id,
                          })
                          if (!result.ok) {
                            toast.error(result.error)
                            return
                          }
                          const n = result.data.removed
                          toast.success("Class slot removed", {
                            description: `${n} upcoming class${n === 1 ? "" : "es"} removed; held classes stay.`,
                          })
                          setSelected(null)
                          router.refresh()
                        })
                      }
                    >
                      Remove slot
                    </Button>
                  )}
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {editable && (
        <AddSlotDialog
          open={adding}
          onOpenChange={setAdding}
          slots={slots}
          batches={batches}
          rooms={rooms}
          onAdded={() => router.refresh()}
        />
      )}
    </div>
  )
}

function AddSlotDialog({
  open,
  onOpenChange,
  slots,
  batches,
  rooms,
  onAdded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  slots: Slot[]
  batches: BatchInfo[]
  rooms: RoomOption[]
  onAdded: () => void
}) {
  const [saving, startSaving] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [day, setDay] = useState<Weekday>("Mon")
  const [start, setStart] = useState("09:00")
  const [end, setEnd] = useState("11:00")
  const [roomId, setRoomId] = useState<string | null>(null)

  const batch = batches.find((b) => b.id === batchId)
  const room = roomId ?? batch?.roomId ?? null
  const roomInfo = rooms.find((r) => r.value === room)
  const validTime = timesInOrder(start, end)
  const noTrainer = !!batch && batch.trainerIds.length === 0
  const candidate: SlotLike | null =
    batch && validTime
      ? {
          batchId: batch.id,
          day,
          start,
          end,
          roomId: room,
          roomName: roomInfo?.label ?? "No room",
          roomOnline: !!roomInfo?.online,
          trainerIds: batch.trainerIds,
          label: `${batch.code} · ${day} ${start}–${end}`,
        }
      : null
  const clashes = candidate ? findClashes(candidate, slots) : []
  const batchItems = batches.map((b) => ({ value: b.id, label: b.code }))
  const dayItems = allWeekdays.map((d) => ({ value: d, label: d }))
  const roomItems = rooms.map(({ value, label }) => ({ value, label }))

  const add = () =>
    startSaving(async () => {
      if (!candidate || !batch) return
      setServerError(null)
      const result = await createSlot({
        batchId: batch.id,
        day,
        start,
        end,
        roomId: roomId ?? "",
      })
      if (!result.ok) {
        setServerError(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      toast.success(`Class added for ${batch.code}`, {
        description: `${result.data.sessions} classes scheduled to the batch end.`,
      })
      onOpenChange(false)
      onAdded()
    })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add class slot</DialogTitle>
          <DialogDescription>
            Weekly class. Clashes are checked as you type.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="slot-batch">Batch</FieldLabel>
            <Select
              value={batchId}
              items={batchItems}
              onValueChange={(v) => {
                setBatchId(v)
                setRoomId(null)
              }}
            >
              <SelectTrigger id="slot-batch" className="w-full">
                <SelectValue placeholder="Select a batch" />
              </SelectTrigger>
              <SelectContent>
                {batchItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="slot-day">Day</FieldLabel>
            <Select
              value={day}
              items={dayItems}
              onValueChange={(v) => v && setDay(v as Weekday)}
            >
              <SelectTrigger id="slot-day" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {dayItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="slot-room">Room</FieldLabel>
            <Select
              value={room}
              items={roomItems}
              onValueChange={(v) => setRoomId(v)}
            >
              <SelectTrigger id="slot-room" className="w-full">
                <SelectValue placeholder="Batch default" />
              </SelectTrigger>
              <SelectContent>
                {roomItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="slot-start">Starts</FieldLabel>
            <Input
              id="slot-start"
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="slot-end">Ends</FieldLabel>
            <Input
              id="slot-end"
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              aria-invalid={!validTime}
            />
          </Field>
        </div>

        {noTrainer && (
          <p
            role="alert"
            className="flex items-center gap-1.5 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertTriangle className="size-4 shrink-0" /> {batch.code} has no
            trainer. Assign a trainer to the batch first.
          </p>
        )}
        {candidate && !noTrainer && (
          <div
            role="status"
            className={cn(
              "rounded-lg p-3 text-sm",
              clashes.length
                ? "bg-destructive/10 text-destructive"
                : "bg-success/10 text-success",
            )}
          >
            {clashes.length ? (
              <>
                <p className="flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="size-4" /> Not available on {day}{" "}
                  {start}–{end}
                </p>
                <ul className="mt-1 list-disc pl-6 text-xs">
                  {clashes.map((c, i) => (
                    <li key={i}>{c.detail}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="size-4" /> Batch, room and trainer are
                all free at this time.
              </p>
            )}
          </div>
        )}
        {!validTime && (
          <p className="text-sm text-destructive">
            End time must be after the start time.
          </p>
        )}
        {serverError && (
          <p className="text-sm text-destructive" role="alert">
            {serverError}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!candidate || noTrainer || clashes.length > 0 || saving}
            onClick={add}
          >
            {saving ? "Saving…" : "Add slot"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Side-by-side lanes for classes that overlap on the same day (e.g. two batches at
 * 10:00). Each overlapping group is split evenly; lone classes use the full width.
 */
function layoutLanes(daySlots: Slot[]) {
  const sorted = [...daySlots].sort(
    (a, b) => minutes(a.start) - minutes(b.start),
  )
  const placed: { slot: Slot; lane: number; lanes: number }[] = []
  let group: typeof placed = []
  let groupEnd = -1
  let laneEnds: number[] = []

  const closeGroup = () => {
    const lanes = Math.max(1, laneEnds.length)
    group.forEach((g) => (g.lanes = lanes))
    placed.push(...group)
    group = []
    laneEnds = []
  }

  for (const slot of sorted) {
    const start = minutes(slot.start)
    const end = minutes(slot.end)
    if (start >= groupEnd) closeGroup()
    let lane = laneEnds.findIndex((e) => e <= start)
    if (lane === -1) lane = laneEnds.push(end) - 1
    else laneEnds[lane] = end
    group.push({ slot, lane, lanes: 1 })
    groupEnd = Math.max(groupEnd, end)
  }
  closeGroup()
  return placed
}
