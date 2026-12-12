import type { Metadata } from "next"
import { Suspense } from "react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listSessions } from "@/server/modules/schedule/sessions"
import { listSlots, timetableChoices } from "@/server/modules/schedule/slots"

export const metadata: Metadata = { title: "My timetable" }

async function Grid() {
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
    />
  )
}

async function Upcoming() {
  const ctx = await getContext()
  const today = campusToday()
  const sessions = await listSessions(ctx, {
    from: today,
    to: addDays(today, 13),
  })
  return (
    <SessionList sessions={sessions} hrefBase="/trainer/classes" showDate />
  )
}

export default function TrainerTimetablePage() {
  return (
    <>
      <PageHeader title="My timetable" description="Your weekly classes." />
      <Suspense fallback={<DetailSkeleton />}>
        <Grid />
      </Suspense>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Next two weeks</CardTitle>
          <CardDescription>
            Includes rescheduled and cancelled classes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<DetailSkeleton />}>
            <Upcoming />
          </Suspense>
        </CardContent>
      </Card>
    </>
  )
}
