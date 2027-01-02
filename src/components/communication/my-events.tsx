import { CalendarDays, MapPin, PartyPopper } from "lucide-react"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { RsvpButtons } from "@/components/communication/rsvp-buttons"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { eventStage, type EventCard } from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"

/** Events ahead for a student, parent or trainer, with their answer. */
export function MyEvents({
  events,
  now,
}: {
  events: EventCard[]
  /** Campus "YYYY-MM-DD HH:MM". */
  now: string
}) {
  const upcoming = events.filter((e) => `${e.date} ${e.end}` > now)
  if (!upcoming.length)
    return (
      <EmptyState
        icon={PartyPopper}
        title="No upcoming events"
        description="Workshops, seminars and ceremonies for you show up here."
      />
    )
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {upcoming.map((e) => {
        const stage = eventStage(e, now)
        const full =
          !!e.capacity && e.going >= e.capacity && e.myAnswer !== "Going"
        return (
          <Card key={e.id} className="gap-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold">{e.title}</h2>
              {e.cancelled === undefined ? (
                <StatusBadge status={e.kind} tone="info" />
              ) : (
                <StatusBadge status="Cancelled" tone="danger" />
              )}
            </div>
            <p className="text-sm text-muted-foreground">{e.description}</p>
            <ul className="grid gap-1 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                {formatDate(e.date, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}{" "}
                · <ZonedRange date={e.date} start={e.start} end={e.end} />
              </li>
              <li className="flex items-center gap-1.5">
                <MapPin className="size-3.5" /> {e.location}
              </li>
            </ul>
            {e.cancelled !== undefined ? (
              <p className="text-xs text-destructive">
                Cancelled. {e.cancelled}
              </p>
            ) : stage === "On now" ? (
              <p className="text-xs text-muted-foreground">On now.</p>
            ) : e.rsvp ? (
              <>
                <RsvpButtons
                  eventId={e.id}
                  title={e.title}
                  initial={e.myAnswer}
                  key={e.myAnswer}
                />
                {full && (
                  <p className="text-xs text-warning">
                    This event is full; you can still answer Maybe.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No RSVP needed.</p>
            )}
          </Card>
        )
      })}
    </div>
  )
}
