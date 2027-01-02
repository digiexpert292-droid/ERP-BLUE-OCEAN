import type { Metadata } from "next"
import { Suspense } from "react"
import {
  CalendarClock,
  CheckCircle2,
  Presentation,
  Radio,
  XCircle,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  ClassesTable,
  type ClassRow,
} from "@/components/schedule/classes-table"
import { addDays, campusToday, startOfWeek } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listSessions } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Classes" }

/** How far back and ahead the list reaches. */
const WINDOW_DAYS = 28

async function Classes() {
  const ctx = await getContext()
  const today = campusToday()
  const sessions = await listSessions(ctx, {
    from: addDays(today, -WINDOW_DAYS),
    to: addDays(today, WINDOW_DAYS),
  })
  const rows: ClassRow[] = sessions.map((s) => ({
    id: s.id,
    date: s.date,
    start: s.start,
    end: s.end,
    when: s.date === today ? "Today" : s.date > today ? "Upcoming" : "Past",
    batch: s.batch,
    topic: s.topic,
    trainer: s.trainers.join(", "),
    room: s.room,
    status:
      s.status === "Completed" && !s.marked && s.students > 0
        ? "No attendance"
        : s.status,
    joinUrl: s.joinUrl,
  }))
  const weekStart = startOfWeek(today)
  const thisWeek = sessions.filter(
    (s) => s.date >= weekStart && s.date <= addDays(weekStart, 6),
  )
  const unmarked = thisWeek.filter(
    (s) => s.status === "Completed" && !s.marked && s.students > 0,
  ).length
  const past = sessions.filter((s) => s.date <= today)

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today"
          value={String(sessions.filter((s) => s.date === today).length)}
          icon={CalendarClock}
        />
        <StatCard
          label="Live now"
          value={String(sessions.filter((s) => s.status === "Live").length)}
          icon={Radio}
          tone="success"
        />
        <StatCard
          label="Completed this week"
          value={String(
            thisWeek.filter((s) => s.status === "Completed").length,
          )}
          icon={CheckCircle2}
          tone="ocean"
          hint={[
            `of ${thisWeek.length}`,
            unmarked && `${unmarked} without attendance`,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        <StatCard
          label="Cancelled (4 weeks)"
          value={String(past.filter((s) => s.status === "Cancelled").length)}
          icon={XCircle}
          tone="danger"
        />
      </div>
      {rows.length ? (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <ClassesTable
              data={rows}
              batches={[...new Set(rows.map((r) => r.batch))].sort()}
            />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={Presentation}
          title="No classes yet"
          description="Add class slots in the timetable; their classes appear here."
        />
      )}
    </>
  )
}

export default function ClassesPage() {
  return (
    <>
      <PageHeader
        title="Classes"
        description="Every class session with its join link, attendance, recording and notes."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Classes />
      </Suspense>
    </>
  )
}
