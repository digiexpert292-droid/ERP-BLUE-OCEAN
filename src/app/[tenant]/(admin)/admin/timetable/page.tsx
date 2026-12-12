import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { TimetableGrid } from "@/components/schedule/timetable-grid"
import { getContext } from "@/server/context/context"
import { listSlots, timetableChoices } from "@/server/modules/schedule/slots"

export const metadata: Metadata = { title: "Timetable" }

async function Timetable() {
  const ctx = await getContext()
  const [slots, choices] = await Promise.all([
    listSlots(ctx),
    timetableChoices(ctx),
  ])
  return (
    <TimetableGrid
      slots={slots}
      batches={choices.batches}
      trainers={choices.trainers}
      rooms={choices.rooms}
      editable
    />
  )
}

export default function TimetablePage() {
  return (
    <>
      <PageHeader
        title="Timetable"
        description="Weekly class times for every batch. Same trainer, room or batch at the same time is blocked."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Timetable />
      </Suspense>
    </>
  )
}
