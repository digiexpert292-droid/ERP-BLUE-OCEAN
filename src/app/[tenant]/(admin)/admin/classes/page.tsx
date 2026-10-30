import type { Metadata } from "next"
import { CalendarClock, CheckCircle2, Radio, XCircle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  ClassesTable,
  type ClassRow,
} from "@/components/schedule/classes-table"
import { batchById, batches, roomById } from "@/lib/mock/academics"
import { sessions, trainerName } from "@/lib/mock/sessions"
import { TODAY, addDays, startOfWeek } from "@/lib/time"

export const metadata: Metadata = { title: "Classes" }

export default function ClassesPage() {
  const rows: ClassRow[] = sessions.map((s) => ({
    id: s.id,
    date: s.date,
    start: s.start,
    end: s.end,
    when: s.date === TODAY ? "Today" : s.date > TODAY ? "Upcoming" : "Past",
    batch: batchById(s.batchId).code,
    topic: s.topic,
    trainer: trainerName(s),
    room: roomById(s.roomId).name,
    status: s.status,
    joinUrl: s.joinUrl,
  }))
  const weekStart = startOfWeek(TODAY)
  const thisWeek = sessions.filter(
    (s) => s.date >= weekStart && s.date <= addDays(weekStart, 6),
  )

  return (
    <>
      <PageHeader
        title="Classes"
        description="Every class session with its join link, attendance, recording and notes."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today"
          value={String(sessions.filter((s) => s.date === TODAY).length)}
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
          hint={`of ${thisWeek.length}`}
        />
        <StatCard
          label="Cancelled (4 weeks)"
          value={String(
            sessions.filter((s) => s.status === "Cancelled").length,
          )}
          icon={XCircle}
          tone="danger"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ClassesTable data={rows} batches={batches.map((b) => b.code)} />
        </CardContent>
      </Card>
    </>
  )
}
