"use client"

import { useState } from "react"
import Link from "next/link"
import { CalendarDays, MapPin, Plus, Users } from "lucide-react"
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/shared/status-badge"
import { ZonedRange } from "@/components/schedule/zoned-time"
import type { CampusEvent } from "@/lib/mock/communication"
import { TODAY, formatDate } from "@/lib/time"

export type EventCard = CampusEvent & { going: number }

const kinds: CampusEvent["kind"][] = [
  "Orientation",
  "Workshop",
  "Seminar",
  "Graduation",
  "Parent meeting",
]

export function EventsManager({
  initial,
  audiences,
}: {
  initial: EventCard[]
  audiences: string[]
}) {
  const [events, setEvents] = useState(initial)
  const [open, setOpen] = useState(false)
  const [d, setD] = useState({
    title: "",
    kind: "Workshop" as CampusEvent["kind"],
    date: TODAY,
    start: "10:00",
    end: "12:00",
    location: "",
    audience: "Everyone",
    description: "",
    rsvp: true,
    capacity: "",
  })
  const valid =
    d.title.trim().length >= 3 &&
    d.date >= TODAY &&
    d.end > d.start &&
    d.location.trim()

  const upcoming = events
    .filter((e) => e.date >= TODAY)
    .sort((a, b) => a.date.localeCompare(b.date))
  const past = events.filter((e) => e.date < TODAY)

  function create() {
    setEvents((all) => [
      ...all,
      {
        id: `ev-new-${all.length}`,
        title: d.title.trim(),
        kind: d.kind,
        date: d.date,
        start: d.start,
        end: d.end,
        location: d.location.trim(),
        audience: d.audience,
        description: d.description,
        rsvp: d.rsvp,
        capacity: d.capacity ? Number(d.capacity) : undefined,
        going: 0,
      },
    ])
    toast.success("Event created", {
      description: `${d.audience} notified; it is on the shared calendar. (Demo)`,
    })
    setOpen(false)
  }

  const list = (items: EventCard[]) => (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((e) => (
        <Link key={e.id} href={`/admin/events/${e.id}`} className="group">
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
              <div className="min-w-0">
                <p className="font-semibold group-hover:text-ocean-500">
                  {e.title}
                </p>
                <StatusBadge status={e.kind} tone="info" />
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
      ))}
    </div>
  )

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus /> New event
        </Button>
      </div>
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        Upcoming
      </h2>
      {list(upcoming)}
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
            <DialogTitle>New event</DialogTitle>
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
                items={audiences.map((a) => ({ value: a, label: a }))}
                onValueChange={(v) => v && setD({ ...d, audience: v })}
              >
                <SelectTrigger id="ev-aud" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {audiences.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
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
                min={TODAY}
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
              <span className="font-medium">Ask for RSVP</span>
              <Switch
                checked={d.rsvp}
                onCheckedChange={(on) => setD({ ...d, rsvp: on })}
              />
            </label>
            <Field>
              <FieldLabel htmlFor="ev-cap">Capacity (optional)</FieldLabel>
              <Input
                id="ev-cap"
                inputMode="numeric"
                value={d.capacity}
                onChange={(e) =>
                  setD({ ...d, capacity: e.target.value.replace(/\D/g, "") })
                }
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={create}>
              Create event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
