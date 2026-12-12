import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarDays, MapPin, PartyPopper } from "lucide-react"
import { Card } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { RsvpButtons } from "@/components/communication/rsvp-buttons"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listEvents } from "@/server/modules/comms/events"

export const metadata: Metadata = { title: "Events" }

async function Content() {
  const ctx = await getContext()
  const today = campusToday()
  const upcoming = (await listEvents(ctx)).filter((e) => e.date >= today)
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
        const full =
          !!e.capacity && e.going >= e.capacity && e.myAnswer !== "Going"
        return (
          <Card key={e.id} className="gap-3 p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold">{e.title}</h2>
              <StatusBadge status={e.kind} tone="info" />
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
            {e.rsvp ? (
              <>
                <RsvpButtons
                  eventId={e.id}
                  title={e.title}
                  initial={e.myAnswer}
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

export default function StudentEventsPage() {
  return (
    <>
      <PageHeader
        title="Events"
        description="Workshops, seminars and ceremonies. Let us know if you are coming."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
