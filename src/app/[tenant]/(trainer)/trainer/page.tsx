import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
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
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { trainerLearning } from "@/server/modules/lms/stats"
import { batchRates } from "@/server/modules/schedule/attendance-stats"
import { listSessions } from "@/server/modules/schedule/sessions"
import { getOwnTrainer } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "Today" }

async function TrainerTodayContent() {
  const ctx = await getContext()
  const TODAY = campusToday()
  // Only the signed-in trainer's own batches (scoped on the server).
  const [mine, me, rates, work] = await Promise.all([
    listSessions(ctx, { from: TODAY, to: addDays(TODAY, 6) }),
    getOwnTrainer(ctx),
    batchRates(ctx),
    trainerLearning(ctx),
  ])
  const today = mine.filter((s) => s.date === TODAY)
  const nextDays = mine.filter(
    (s) => s.date > TODAY && s.status !== "Cancelled",
  )
  const toMark = today.filter(
    (s) => (s.status === "Completed" || s.status === "Live") && s.marked === 0,
  )
  const next = today.find((s) => s.status === "Scheduled") ?? nextDays[0]
  const batches = me?.batches ?? []
  const unmarked = work.submissions + work.writtenAnswers
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? "" : "s"}`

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
              ? `next: ${formatDate(next.date, { weekday: "short" })} ${next.start}`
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
          value={String(unmarked)}
          icon={NotebookPen}
          tone={unmarked ? "warning" : "success"}
          hint={
            unmarked
              ? [
                  work.submissions && plural(work.assignments, "assignment"),
                  work.writtenAnswers &&
                    plural(work.writtenAnswers, "quiz answer"),
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "all marked"
          }
        />
        <StatCard
          label="Marks pending approval"
          value={String(work.sheetsSent)}
          icon={ClipboardList}
          tone={work.sheetsReturned ? "danger" : "success"}
          hint={
            work.sheetsReturned
              ? `${plural(work.sheetsReturned, "sheet")} returned to you`
              : "sent to coordinator"
          }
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
            <CardDescription>
              Attendance since each batch started
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {!batches.length && (
              <p className="text-sm text-muted-foreground">
                No batches assigned yet.
              </p>
            )}
            {batches.map((b) => {
              const rate = rates.get(b.id)?.rate ?? null
              return (
                <div key={b.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{b.code}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {rate === null ? "—" : `${rate}%`}
                    </span>
                  </div>
                  <Progress value={rate ?? 0} className="mt-2" />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {b.students} students · {b.mode}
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

export default function TrainerToday() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TrainerTodayContent />
    </Suspense>
  )
}
