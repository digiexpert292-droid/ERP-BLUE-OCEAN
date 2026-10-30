import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TimetableGrid } from "@/components/schedule/timetable-grid"
import { slots } from "@/lib/mock/schedule"
import {
  batchInfos,
  roomOptions,
  trainerOptions,
} from "@/lib/mock/schedule-views"

export const metadata: Metadata = { title: "Timetable" }

export default function TimetablePage() {
  return (
    <>
      <PageHeader
        title="Timetable"
        description="Weekly class times for every batch. Same trainer, room or batch at the same time is blocked."
      />
      <TimetableGrid
        slots={slots}
        batches={batchInfos}
        trainers={trainerOptions}
        rooms={roomOptions}
        editable
      />
    </>
  )
}
