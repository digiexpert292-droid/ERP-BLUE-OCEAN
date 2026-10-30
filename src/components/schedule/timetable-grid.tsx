"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, CheckCircle2, Globe, Plus, Video } from "lucide-react"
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
  weekdays,
  type Slot,
  type Weekday,
} from "@/lib/mock/schedule"
import {
  TODAY,
  addDays,
  minutes,
  startOfWeek,
  zoneShort,
  zonedTime,
} from "@/lib/time"
import { cn } from "@/lib/utils"

export type BatchInfo = {
  id: string
  code: string
  course: string
  roomId: string
  trainerIds: string[]
  online: boolean
}
type Option = { value: string; label: string }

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
  slots: Slot[]
  batches: BatchInfo[]
  trainers: Option[]
  rooms: Option[]
  /** Admin view: filter switcher and "Add class slot" with clash check. */
  editable?: boolean
  /** Show only these batch ids (trainer and student timetables). */
  onlyBatchIds?: string[]
}

export function TimetableGrid({
  slots: initial,
  batches,
  trainers,
  rooms,
  editable,
  onlyBatchIds,
}: TimetableGridProps) {
  const zone = useTimeZone()
  const [slots, setSlots] = useState(initial)
  const [view, setView] = useState<View>("batch")
  const [filter, setFilter] = useState<string>("all")
  const [selected, setSelected] = useState<Slot | null>(null)
  const [adding, setAdding] = useState(false)

  const batchMap = useMemo(
    () => new Map(batches.map((b) => [b.id, b])),
    [batches],
  )
  const colorOf = (batchId: string) =>
    palette[batches.findIndex((b) => b.id === batchId) % palette.length]!
  const weekStart = startOfWeek(TODAY)
  const dateOf = (day: Weekday) => addDays(weekStart, weekdays.indexOf(day))

  const visible = slots.filter((s) => {
    if (onlyBatchIds && !onlyBatchIds.includes(s.batchId)) return false
    if (filter === "all") return true
    if (view === "batch") return s.batchId === filter
    if (view === "trainer") return s.trainerIds.includes(filter)
    return s.roomId === filter
  })

  // Visible hour range follows the viewer's zone (e.g. 09:00 PKT is 05:00 in Spain).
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

  const clashes = slots.flatMap((s) =>
    findClashes(s, slots).map((c) => ({ a: s, c })),
  )
  // Each clashing pair is found from both sides, so count unique pairs.
  const clashPairs = new Set(
    clashes.map((x) => [x.a.id, x.c.slot.id].sort().join("|")),
  ).size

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
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
              clashes.length
                ? "bg-destructive/10 text-destructive"
                : "bg-success/10 text-success",
            )}
          >
            {clashes.length ? (
              <AlertTriangle className="size-3.5" />
            ) : (
              <CheckCircle2 className="size-3.5" />
            )}
            {clashes.length
              ? `${clashPairs} clash${clashPairs > 1 ? "es" : ""}`
              : "No clashes"}
          </span>
          <Button className="lg:ml-auto" onClick={() => setAdding(true)}>
            <Plus /> Add class slot
          </Button>
        </div>
      )}

      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Globe className="size-3.5" /> Times shown in {zoneShort(zone)}
        {zone !== "Asia/Karachi" && " (campus runs on PKT)"}. Change the zone
        from the top bar.
      </p>

      <Card className="gap-0 overflow-x-auto p-0">
        <div className="grid min-w-[760px] grid-cols-[56px_repeat(6,1fr)]">
          <div className="border-b bg-muted/50" />
          {weekdays.map((d) => {
            const date = dateOf(d)
            const isToday = date === TODAY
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
                  const b = batchMap.get(s.batchId)!
                  const top =
                    ((local(s, s.start) - firstHour * 60) / 60) * HOUR_PX
                  const height =
                    ((local(s, s.end) - local(s, s.start)) / 60) * HOUR_PX
                  const clash = clashes.some((x) => x.a.id === s.id)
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
                        colorOf(s.batchId),
                        clash && "ring-2 ring-destructive",
                      )}
                    >
                      <p className="font-semibold tabular-nums">
                        {zonedTime(dateOf(d), s.start, zone)}–
                        {zonedTime(dateOf(d), s.end, zone)}
                      </p>
                      <p className="truncate font-medium">{b.code}</p>
                      {height > 70 && (
                        <p className="truncate opacity-75">{s.room}</p>
                      )}
                      {b.online && height > 90 && (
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

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {batchMap.get(selected.batchId)!.code}
                </DialogTitle>
                <DialogDescription>
                  {batchMap.get(selected.batchId)!.course}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[100px_1fr] gap-y-2 text-sm">
                <dt className="text-muted-foreground">When</dt>
                <dd>
                  Every {selected.day},{" "}
                  {zonedTime(dateOf(selected.day), selected.start, zone)}–
                  {zonedTime(dateOf(selected.day), selected.end, zone)}{" "}
                  {zoneShort(zone)}
                </dd>
                <dt className="text-muted-foreground">Campus time</dt>
                <dd>
                  {selected.start}–{selected.end} PKT
                </dd>
                <dt className="text-muted-foreground">Room</dt>
                <dd>{selected.room}</dd>
                <dt className="text-muted-foreground">Trainer</dt>
                <dd>
                  {selected.trainerIds
                    .map((t) => trainers.find((o) => o.value === t)?.label)
                    .join(", ") || "Not assigned"}
                </dd>
              </dl>
              {editable && (
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSlots((list) =>
                        list.filter((s) => s.id !== selected.id),
                      )
                      toast.success("Class slot removed", {
                        description:
                          "Students and trainer are notified. (Demo)",
                      })
                      setSelected(null)
                    }}
                  >
                    Remove slot
                  </Button>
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
          onAdd={(slot) => {
            setSlots((list) => [...list, slot])
            toast.success(
              `Class added for ${batchMap.get(slot.batchId)!.code}`,
              { description: "Students see it in their timetable. (Demo)" },
            )
          }}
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
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  slots: Slot[]
  batches: BatchInfo[]
  rooms: Option[]
  onAdd: (slot: Slot) => void
}) {
  const [batchId, setBatchId] = useState<string | null>(null)
  const [day, setDay] = useState<Weekday>("Mon")
  const [start, setStart] = useState("09:00")
  const [end, setEnd] = useState("11:00")
  const [roomId, setRoomId] = useState<string | null>(null)

  const batch = batches.find((b) => b.id === batchId)
  const room = roomId ?? batch?.roomId ?? null
  const validTime = minutes(end) > minutes(start)
  const candidate =
    batch && room && validTime
      ? {
          batchId: batch.id,
          day,
          start,
          end,
          roomId: room,
          trainerIds: batch.trainerIds,
        }
      : null
  const clashes = candidate ? findClashes(candidate, slots) : []
  const batchItems = batches.map((b) => ({ value: b.id, label: b.code }))
  const dayItems = weekdays.map((d) => ({ value: d, label: d }))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add class slot</DialogTitle>
          <DialogDescription>
            Weekly class in campus time (PKT). Clashes are checked as you type.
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
              items={rooms}
              onValueChange={(v) => setRoomId(v)}
            >
              <SelectTrigger id="slot-room" className="w-full">
                <SelectValue placeholder="Batch default" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((o) => (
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

        {candidate && (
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
                  <AlertTriangle className="size-4" /> {clashes.length} clash
                  {clashes.length > 1 ? "es" : ""} found
                </p>
                <ul className="mt-1 list-disc pl-6 text-xs">
                  {clashes.map((c, i) => (
                    <li key={i}>{c.detail}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="size-4" /> No clashes for batch, room
                or trainer.
              </p>
            )}
          </div>
        )}
        {!validTime && (
          <p className="text-sm text-destructive">
            End time must be after the start time.
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!candidate || clashes.length > 0}
            onClick={() => {
              onAdd({
                ...candidate!,
                id: `${candidate!.batchId}-${day}-${start}`,
                room: rooms.find((r) => r.value === candidate!.roomId)!.label,
              })
              onOpenChange(false)
            }}
          >
            Add slot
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
