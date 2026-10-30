import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { EventsManager } from "@/components/communication/events-manager"
import { batches } from "@/lib/mock/academics"
import { campusEvents, rsvpsFor } from "@/lib/mock/communication"

export const metadata: Metadata = { title: "Events" }

export default function EventsPage() {
  return (
    <>
      <PageHeader
        title="Events"
        description="Orientation, workshops, seminars, graduation and parent meetings — with RSVP and attendance."
      />
      <EventsManager
        initial={campusEvents.map((e) => ({
          ...e,
          going: rsvpsFor(e).filter((r) => r.answer === "Going").length,
        }))}
        audiences={[
          "Everyone",
          "All students",
          "Staff only",
          ...batches.map((b) => b.code),
        ]}
      />
    </>
  )
}
