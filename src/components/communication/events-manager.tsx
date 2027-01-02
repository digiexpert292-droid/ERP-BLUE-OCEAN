"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarDays, MapPin, Pencil, Plus, Users } from "lucide-react"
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { StatusBadge } from "@/components/shared/status-badge"
import { ZonedRange } from "@/components/schedule/zoned-time"
import {
  EVENT_KINDS,
  type CampusEvent,
  type EventCard,
} from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"
import { saveEvent } from "@/server/modules/comms/actions"

const kinds = EVENT_KINDS

/** Audience choices: fixed groups plus courses and batches (by id). */
export type EventAudienceChoice = { value: string; label: string }

const Cancelled = ({ event }: { event: EventCard }) =>
  event.cancelled === undefined ? null : (
    <StatusBadge status="Cancelled" tone="danger" />
  )

export function EventsManager({
  initial,
  audiences,
  canEdit,
  now,
}: {
  initial: EventCard[]
  audiences: EventAudienceChoice[]
  canEdit: boolean
  /** Campus "YYYY-MM-DD HH:MM". */
  now: string
}) {
  const today = now.slice(0, 10)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const events = initial
  const over = (e: EventCard) => `${e.date} ${e.end}` <= now
  const canChange = (e: EventCard) =>
    canEdit && !over(e) && e.cancelled === undefined
  const [view, setView] = useState<RecordView>("grid")
  const [open, setOpen] = useState(false)
  const blank = {
    id: undefined as string | undefined,
    title: "",
    kind: "Workshop" as CampusEvent["kind"],
    date: today,
    start: "10:00",
    end: "12:00",
    location: "",
    audience: "Everyone",
    description: "",
    rsvp: true,
    capacity: "",
    /** The date it had, which may stay even when it is today or earlier. */
    was: "",
  }
  const [d, setD] = useState(blank)
  const editing = !!d.id

  function startNew() {
    setD(blank)
    setOpen(true)
  }

  function startEdit(e: EventCard) {
    setD({
      id: e.id,
      title: e.title,
      kind: e.kind,
      date: e.date,
      start: e.start,
      end: e.end,
      location: e.location,
      audience:
        e.audienceRef &&
        (e.audienceKind === "Course" || e.audienceKind === "Batch")
          ? `${e.audienceKind}:${e.audienceRef}`
          : e.audienceKind,
      description: e.description,
      rsvp: e.rsvp,
      capacity: e.capacity ? String(e.capacity) : "",
      was: e.date,
    })
    setOpen(true)
  }

  const valid =
    d.title.trim().length >= 3 &&
    (d.date >= today || d.date === d.was) &&
    d.end > d.start &&
    d.location.trim()

  const upcoming = events
    .filter((e) => !over(e))
    .sort((a, b) =>
      `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`),
    )
  const past = events.filter(over).sort((a, b) => b.date.localeCompare(a.date))

  function create() {
    // "Course:<id>" / "Batch:<id>" carry the record id.
    const [kind, ref] = d.audience.includes(":")
      ? d.audience.split(":")
      : [d.audience, undefined]
    startTransition(async () => {
      const r = await saveEvent({
        id: d.id,
        title: d.title.trim(),
        kind: d.kind,
        date: d.date,
        start: d.start,
        end: d.end,
        location: d.location.trim(),
        audience: kind,
        audienceRef: ref,
        description: d.description,
        rsvp: d.rsvp,
        capacity: d.capacity ? Number(d.capacity) : null,
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(editing ? "Event updated" : "Event created", {
        description: editing
          ? "A new time or place is told to everyone invited."
          : "Its audience was notified.",
      })
      setOpen(false)
      router.refresh()
    })
  }

  const list = (items: EventCard[]) =>
    view === "list" ? (
      <RecordsView
        view="list"
        items={items}
        rowKey={(e) => e.id}
        titleLabel="Event"
        title={(e) => (
          <Link
            href={`/admin/events/${e.id}`}
            className="hover:text-ocean-500 dark:hover:text-wave-400"
          >
            {e.title}
          </Link>
        )}
        fields={[
          {
            label: "Type",
            cell: (e) => (
              <span className="flex flex-wrap gap-1">
                <StatusBadge status={e.kind} tone="info" />
                <Cancelled event={e} />
              </span>
            ),
          },
          {
            label: "When",
            cell: (e) => (
              <ZonedRange date={e.date} start={e.start} end={e.end} />
            ),
          },
          { label: "Where", cell: (e) => e.location },
          { label: "For", cell: (e) => e.audience },
          {
            label: "Going",
            numeric: true,
            cell: (e) =>
              e.rsvp
                ? `${e.going}${e.capacity ? ` / ${e.capacity}` : ""}`
                : "—",
          },
        ]}
        actions={
          canEdit
            ? (e) =>
                canChange(e) ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${e.title}`}
                    onClick={() => startEdit(e)}
                  >
                    <Pencil />
                  </Button>
                ) : null
            : undefined
        }
      />
    ) : (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((e) => (
          <div key={e.id} className="relative">
            {canChange(e) && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="absolute top-3 right-3 z-10"
                aria-label={`Edit ${e.title}`}
                onClick={() => startEdit(e)}
              >
                <Pencil />
              </Button>
            )}
            <Link href={`/admin/events/${e.id}`} className="group">
              <Card className="h-full gap-3 p-5 transition-shadow group-hover:shadow-md">
                <div className="flex items-start gap-3">
                  <div className="grid w-12 shrink-0 place-items-center rounded-xl bg-wave-100 py-1.5 text-navy-800 dark:bg-wave-400/15 dark:text-wave-200">
                    <span className="text-[10px] font-semibold uppercase">
                      {formatDate(e.date, { month: "short" })}
                    </span>
                    <span className="text-lg leading-none font-bold">
                      {Number(e.date.slice(8))}
                    </span>
                  </div>
                  <div className="min-w-0 pr-8">
                    <p className="font-semibold group-hover:text-ocean-500">
                      {e.title}
                    </p>
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge status={e.kind} tone="info" />
                      <Cancelled event={e} />
                    </span>
                  </div>
                </div>
                <ul className="grid gap-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" />{" "}
                    <ZonedRange date={e.date} start={e.start} end={e.end} />
                  </li>
                  <li className="flex items-center gap-1.5">
                    <MapPin className="size-3.5" /> {e.location}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Users className="size-3.5" /> {e.audience}
                    {e.rsvp &&
                      ` · ${e.going} going${e.capacity ? ` of ${e.capacity}` : ""}`}
                  </li>
                </ul>
              </Card>
            </Link>
          </div>
        ))}
      </div>
    )

  return (
    <>
      <div className="mb-4 flex justify-end gap-2">
        {events.length > 0 && <ViewToggle view={view} onChange={setView} />}
        {canEdit && (
          <Button onClick={startNew}>
            <Plus /> New event
          </Button>
        )}
      </div>
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        Upcoming
      </h2>
      {upcoming.length ? (
        list(upcoming)
      ) : (
        <EmptyState
          icon={CalendarDays}
          title="No upcoming events"
          description="Orientation, workshops, seminars, graduation and parent meetings show here."
        />
      )}
      {past.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Past
          </h2>
          {list(past)}
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit event" : "New event"}</DialogTitle>
            <DialogDescription>
              Orientation, workshop, seminar, graduation or parent meeting.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ev-title">Title</FieldLabel>
              <Input
                id="ev-title"
                value={d.title}
                onChange={(e) => setD({ ...d, title: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ev-kind">Type</FieldLabel>
              <Select
                value={d.kind}
                items={kinds.map((k) => ({ value: k, label: k }))}
                onValueChange={(v) =>
                  v && setD({ ...d, kind: v as CampusEvent["kind"] })
                }
              >
                <SelectTrigger id="ev-kind" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {kinds.map((k) => (
                    <SelectItem key={k} value={k}>
                      {k}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ev-aud">Audience</FieldLabel>
              <Select
                value={d.audience}
                items={audiences}
                onValueChange={(v) => v && setD({ ...d, audience: v })}
              >
                <SelectTrigger id="ev-aud" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {audiences.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ev-date">Date</FieldLabel>
              <Input
                id="ev-date"
                type="date"
                min={today}
                value={d.date}
                onChange={(e) => setD({ ...d, date: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field>
                <FieldLabel htmlFor="ev-start">Starts</FieldLabel>
                <Input
                  id="ev-start"
                  type="time"
                  value={d.start}
                  onChange={(e) => setD({ ...d, start: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="ev-end">Ends</FieldLabel>
                <Input
                  id="ev-end"
                  type="time"
                  value={d.end}
                  onChange={(e) => setD({ ...d, end: e.target.value })}
                />
              </Field>
            </div>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ev-loc">Location</FieldLabel>
              <Input
                id="ev-loc"
                value={d.location}
                placeholder="Seminar Hall or Zoom"
                onChange={(e) => setD({ ...d, location: e.target.value })}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ev-desc">Description</FieldLabel>
              <Textarea
                id="ev-desc"
                rows={3}
                value={d.description}
                onChange={(e) => setD({ ...d, description: e.target.value })}
              />
            </Field>
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
              <span>
                <span className="block font-medium">Ask who is coming</span>
                <span className="block text-xs text-muted-foreground">
                  RSVP: people reply Going, Maybe or Not going.
                </span>
              </span>
              <Switch
                checked={d.rsvp}
                onCheckedChange={(on) => setD({ ...d, rsvp: on })}
              />
            </label>
            <Field>
              <FieldLabel htmlFor="ev-cap">Seats (optional)</FieldLabel>
              <Input
                id="ev-cap"
                inputMode="numeric"
                value={d.capacity}
                onChange={(e) =>
                  setD({ ...d, capacity: e.target.value.replace(/\D/g, "") })
                }
              />
              <FieldDescription>
                Replies stop once this many are going.
              </FieldDescription>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid || pending} onClick={create}>
              {editing ? "Save changes" : "Create event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
