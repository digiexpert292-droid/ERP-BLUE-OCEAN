import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { MyEvents } from "@/components/communication/my-events"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listEvents } from "@/server/modules/comms/events"

export const metadata: Metadata = { title: "Events" }

async function Content() {
  const events = await listEvents(await getContext())
  const clock = campusClock(new Date())
  return <MyEvents events={events} now={`${clock.date} ${clock.time}`} />
}

export default function ParentEventsPage() {
  return (
    <>
      <PageHeader
        title="Events"
        description="Parent meetings, ceremonies and your children's events. Let us know if you are coming."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
