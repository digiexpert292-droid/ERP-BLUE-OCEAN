import type { Metadata } from "next"
import { CalendarDays, MapPin } from "lucide-react"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { RsvpButtons } from "@/components/communication/rsvp-buttons"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { campusEvents, rsvpsFor } from "@/lib/mock/communication"
import { CURRENT_STUDENT_ID } from "@/lib/mock/people"
import { TODAY, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Events" }

export default function StudentEventsPage() {
  const upcoming = campusEvents
    .filter((e) => e.date >= TODAY && e.audience !== "Staff only")
    .sort((a, b) => a.date.localeCompare(b.date))

  return (
    <>
      <PageHeader
        title="Events"
        description="Workshops, seminars and ceremonies. Let us know if you are coming."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {upcoming.map((e) => {
          const mine = rsvpsFor(e).find(
            (r) => r.personId === CURRENT_STUDENT_ID,
          )?.answer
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
                <RsvpButtons title={e.title} initial={mine} />
              ) : (
                <p className="text-xs text-muted-foreground">No RSVP needed.</p>
              )}
            </Card>
          )
        })}
      </div>
    </>
  )
}
