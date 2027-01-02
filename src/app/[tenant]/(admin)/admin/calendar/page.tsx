import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { CampusCalendar } from "@/components/schedule/campus-calendar"
import type { CalendarItem } from "@/components/schedule/campus-calendar"
import { sittingName } from "@/lib/exam-rules"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listExams } from "@/server/modules/exams/exams"
import { listAssignments } from "@/server/modules/lms/assignments"
import { listEvents } from "@/server/modules/comms/events"
import { listHolidays } from "@/server/modules/schedule/holidays"
import { listSessions } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Calendar" }

async function Calendar() {
  const ctx = await getContext()
  const today = campusToday()
  // Classes from a month back to four months ahead; holidays all year.
  const [sessions, holidays, events, exams, assignments] = await Promise.all([
    listSessions(ctx, { from: addDays(today, -31), to: addDays(today, 122) }),
    listHolidays(ctx),
    listEvents(ctx),
    (await canDo(ctx, "exams", "view")) ? listExams(ctx) : [],
    (await canDo(ctx, "assessments", "view")) ? listAssignments(ctx) : [],
  ])
  const items = (
    [
      ...sessions.map((s) => ({
        id: s.id,
        date: s.date,
        start: s.start,
        end: s.end,
        title: s.batch,
        sub: `${s.topic} · ${s.trainers.join(", ") || "No trainer"}`,
        type: "class" as const,
        href: `/admin/classes/${s.id}`,
        cancelled: s.status === "Cancelled",
      })),
      ...holidays.map((h) => ({
        id: `hol-${h.id}`,
        date: h.date,
        title: h.name,
        sub: "Holiday · institute closed",
        type: "holiday" as const,
      })),
      ...events.map((e) => ({
        id: `ev-${e.id}`,
        date: e.date,
        start: e.start,
        end: e.end,
        title: e.title,
        sub: `${e.kind} · ${e.audience}`,
        type: "event" as const,
        href: `/admin/events/${e.id}`,
        cancelled: e.cancelled !== undefined,
      })),
      ...exams.map((e) => ({
        id: `ex-${e.id}`,
        date: e.date,
        start: e.start,
        end: e.end,
        title: `${sittingName(e)} exam`,
        sub: `${e.batch} · ${e.room}`,
        type: "exam" as const,
        href: `/admin/exams/${e.id}`,
        cancelled: e.status === "Cancelled",
      })),
      ...assignments
        .filter((a) => a.status !== "Draft")
        .map((a) => ({
          id: `as-${a.id}`,
          date: a.due,
          title: `Due: ${a.title}`,
          sub: `${a.batch} · ${a.unit}`,
          type: "deadline" as const,
          href: `/admin/assignments/${a.id}`,
        })),
    ] as CalendarItem[]
  ).sort((a, b) =>
    (a.date + (a.start ?? "00:00")).localeCompare(
      b.date + (b.start ?? "00:00"),
    ),
  )
  return <CampusCalendar items={items} today={today} />
}

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="Calendar"
        description="Classes, exams, events, holidays and deadlines in one shared calendar."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/timetable" />}
          >
            <Plus /> Add class slot
          </Button>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Calendar />
      </Suspense>
    </>
  )
}
