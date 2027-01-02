import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { EventsManager } from "@/components/communication/events-manager"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listEvents } from "@/server/modules/comms/events"

export const metadata: Metadata = { title: "Events" }

async function Content() {
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const [events, canEdit, courses, batches] = await Promise.all([
    listEvents(ctx),
    canDo(ctx, "events", "full"),
    ctx.db.course.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    ctx.db.batch.findMany({
      where: { status: { not: "COMPLETED" } },
      orderBy: { code: "asc" },
      select: { id: true, code: true },
    }),
  ])
  return (
    <EventsManager
      initial={events}
      canEdit={canEdit}
      now={`${clock.date} ${clock.time}`}
      audiences={[
        { value: "Everyone", label: "Everyone" },
        { value: "Staff", label: "Staff only" },
        ...courses.map((c) => ({ value: `Course:${c.id}`, label: c.name })),
        ...batches.map((b) => ({ value: `Batch:${b.id}`, label: b.code })),
      ]}
    />
  )
}

export default function EventsPage() {
  return (
    <>
      <PageHeader
        title="Events"
        description="Orientation, workshops, seminars, graduation and parent meetings — with RSVP and attendance."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
