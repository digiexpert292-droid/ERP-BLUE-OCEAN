import type { Metadata } from "next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { SessionList } from "@/components/schedule/session-list"
import { TimetableGrid } from "@/components/schedule/timetable-grid"
import { batchById } from "@/lib/mock/academics"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { slots } from "@/lib/mock/schedule"
import {
  batchInfos,
  roomOptions,
  trainerOptions,
} from "@/lib/mock/schedule-views"
import { sessionsForBatch } from "@/lib/mock/sessions"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "Timetable" }

export default function StudentTimetablePage() {
  const student = studentById(CURRENT_STUDENT_ID)!
  const batch = batchById(student.batchId)
  const upcoming = sessionsForBatch(batch.id).filter(
    (s) => s.date >= TODAY && s.date <= addDays(TODAY, 13),
  )

  return (
    <>
      <PageHeader
        title="Timetable"
        description={`${batch.code} · class times in your own time zone, with join links.`}
      />
      <TimetableGrid
        slots={slots}
        batches={batchInfos}
        trainers={trainerOptions}
        rooms={roomOptions}
        onlyBatchIds={[batch.id]}
      />
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Upcoming classes</CardTitle>
          <CardDescription>
            Changes and cancellations show here and as notifications.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SessionList sessions={upcoming} showDate />
        </CardContent>
      </Card>
    </>
  )
}
