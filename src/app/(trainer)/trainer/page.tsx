import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarCheck,
  ClipboardList,
  NotebookPen,
  Presentation,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { SessionList } from "@/components/schedule/session-list"
import {
  CURRENT_TRAINER_ID,
  batchesForTrainer,
  studentsInBatch,
} from "@/lib/mock/people"
import {
  attendanceFor,
  batchAttendance,
  sessionsForTrainer,
} from "@/lib/mock/sessions"
import { TODAY, addDays, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Today" }

export default function TrainerToday() {
  const mine = sessionsForTrainer(CURRENT_TRAINER_ID)
  const today = mine.filter((s) => s.date === TODAY)
  const nextDays = mine.filter(
    (s) =>
      s.date > TODAY && s.date <= addDays(TODAY, 6) && s.status !== "Cancelled",
  )
  const toMark = today.filter(
    (s) =>
      (s.status === "Completed" || s.status === "Live") &&
      attendanceFor(s).some((r) => r.mark === null),
  )
  const next = today.find((s) => s.status === "Scheduled") ?? nextDays[0]
  const batches = batchesForTrainer(CURRENT_TRAINER_ID)

  return (
    <>
      <PageHeader
        title="Today"
        description={`${formatDate(TODAY, { weekday: "long", day: "numeric", month: "long" })} · ${today.length} class${today.length === 1 ? "" : "es"}`}
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/trainer/timetable" />}
          >
            My timetable
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Classes today"
          value={String(today.length)}
          icon={Presentation}
          tone="ocean"
          hint={
            next
              ? `next: ${formatDate(next.date, { weekday: "short" })} ${next.start} PKT`
              : undefined
          }
        />
        <StatCard
          label="Attendance to mark"
          value={String(toMark.length)}
          icon={CalendarCheck}
          tone={toMark.length ? "warning" : "success"}
          hint={toMark[0]?.topic}
        />
        <StatCard
          label="Submissions to mark"
          value="12"
          icon={NotebookPen}
          hint="across 2 assignments"
        />
        <StatCard
          label="Marks pending approval"
          value="2"
          icon={ClipboardList}
          tone="success"
          hint="sent to coordinator"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>My classes today</CardTitle>
              <CardDescription>
                Join with one click, then mark attendance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SessionList
                sessions={today}
                hrefBase="/trainer/classes"
                attendanceAction
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Next 7 days</CardTitle>
              <CardAction>
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/trainer/timetable" />}
                >
                  Timetable
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <SessionList
                sessions={nextDays}
                hrefBase="/trainer/classes"
                showDate
              />
            </CardContent>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>My batches</CardTitle>
            <CardDescription>Attendance over the last 4 weeks</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {batches.map((b) => {
              const { rate } = batchAttendance(b.id)
              return (
                <div key={b.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{b.code}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {rate}%
                    </span>
                  </div>
                  <Progress value={rate} className="mt-2" />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {studentsInBatch(b.id).length} students · {b.mode}
                  </p>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
