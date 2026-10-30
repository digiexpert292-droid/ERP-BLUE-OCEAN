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
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { slots } from "@/lib/mock/schedule"
import {
  batchInfos,
  roomOptions,
  trainerOptions,
} from "@/lib/mock/schedule-views"
import { sessionsForTrainer } from "@/lib/mock/sessions"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "My timetable" }

export default function TrainerTimetablePage() {
  const mine = batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)
  const upcoming = sessionsForTrainer(CURRENT_TRAINER_ID).filter(
    (s) => s.date >= TODAY && s.date <= addDays(TODAY, 13),
  )

  return (
    <>
      <PageHeader
        title="My timetable"
        description="Your weekly classes in your own time zone."
      />
      <TimetableGrid
        slots={slots}
        batches={batchInfos}
        trainers={trainerOptions}
        rooms={roomOptions}
        onlyBatchIds={mine}
      />
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Next two weeks</CardTitle>
          <CardDescription>
            Includes rescheduled and cancelled classes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SessionList
            sessions={upcoming}
            hrefBase="/trainer/classes"
            showDate
          />
        </CardContent>
      </Card>
    </>
  )
}
