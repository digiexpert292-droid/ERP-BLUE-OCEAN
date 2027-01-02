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
import { CancelEvent } from "@/components/communication/cancel-event"
import { EventAttendance } from "@/components/communication/event-attendance"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { eventStage } from "@/lib/comms-rules"
import { campusClock, formatDate } from "@/lib/time"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { DeleteButton } from "@/components/shared/delete-button"
import { deleteEvent } from "@/server/modules/comms/actions"
import { eventDetail } from "@/server/modules/comms/events"

export const metadata: Metadata = { title: "Event" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const { id } = await params
  const detail = await eventDetail(ctx, id)
  if (!detail) notFound()
  const canDelete = await canAdminDelete(ctx, "events")
  const { event: e, rsvps, counts } = detail
  const going = counts.going
  const attended = counts.attended
  const stage = eventStage(e, `${clock.date} ${clock.time}`)
  const past = stage === "Held"
  // Attendance opens on the day.
  const canMark = stage !== "Cancelled" && e.date <= clock.date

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
              status={stage}
              tone={
                stage === "Cancelled" ? "danger" : past ? "neutral" : "success"
              }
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
        actions={
          <>
            {(stage === "Upcoming" || stage === "On now") && (
              <CancelEvent id={e.id} />
            )}
            {canDelete && (
              <DeleteButton
                what="event"
                name={e.title}
                remove={deleteEvent.bind(null, { id: e.id })}
                after="/admin/events"
              />
            )}
          </>
        }
      />
      {e.cancelled !== undefined && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          Cancelled: {e.cancelled}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {e.rsvp ? (
          <EventAttendance eventId={e.id} rsvps={rsvps} canMark={canMark} />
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
            {canMark && e.rsvp && (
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
