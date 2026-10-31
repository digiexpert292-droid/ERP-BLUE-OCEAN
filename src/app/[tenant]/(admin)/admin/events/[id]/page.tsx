import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { CalendarDays, MapPin, PartyPopper, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SectionTitle } from "@/components/shared/info-list"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { EventAttendance } from "@/components/communication/event-attendance"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { campusEvents, eventById, rsvpsFor } from "@/lib/mock/communication"
import { TODAY, formatDate } from "@/lib/time"

export function generateStaticParams() {
  return campusEvents.map((e) => ({ id: e.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/events/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: eventById(id)?.title ?? "Event" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const e = eventById(id)
  if (!e) notFound()
  const rsvps = rsvpsFor(e)
  const going = rsvps.filter((r) => r.answer === "Going").length
  const attended = rsvps.filter((r) => r.attended).length
  const past = e.date <= TODAY

  return (
    <>
      <ProfileHeader
        backHref="/admin/events"
        backLabel="Events"
        icon={PartyPopper}
        title={e.title}
        subtitle={e.description}
        badges={
          <>
            <StatusBadge status={e.kind} tone="info" />
            <StatusBadge
              status={past ? "Held" : "Upcoming"}
              tone={past ? "neutral" : "success"}
            />
          </>
        }
        meta={[
          {
            icon: CalendarDays,
            label: formatDate(e.date, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }),
          },
          { icon: MapPin, label: e.location },
          { icon: Users, label: e.audience },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {e.rsvp ? (
          <EventAttendance rsvps={rsvps} canMark={past} />
        ) : (
          <Card>
            <CardContent className="text-sm text-muted-foreground">
              This event does not ask for RSVP. Invitations went to{" "}
              {e.audience.toLowerCase()}.
            </CardContent>
          </Card>
        )}
        <Card className="h-fit">
          <CardContent className="grid gap-4">
            <SectionTitle title="Summary" />
            <p className="text-sm">
              <ZonedRange date={e.date} start={e.start} end={e.end} />
            </p>
            {e.rsvp && (
              <div>
                <div className="flex justify-between text-sm">
                  <span>Going</span>
                  <span className="tabular-nums">
                    {going}
                    {e.capacity ? ` / ${e.capacity}` : ""}
                  </span>
                </div>
                {e.capacity && (
                  <Progress
                    value={(going / e.capacity) * 100}
                    className="mt-2"
                  />
                )}
              </div>
            )}
            {past && e.rsvp && (
              <p className="text-sm">
                Attended:{" "}
                <span className="font-semibold tabular-nums">{attended}</span>{" "}
                of {going} who said they would come
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function EventPage({
  params,
}: PageProps<"/[tenant]/admin/events/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
