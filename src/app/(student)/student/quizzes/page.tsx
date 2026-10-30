import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, Clock, FileQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { attemptsFor, quizTotal, quizzes } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { TODAY, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Quizzes" }

export default function StudentQuizzesPage() {
  const me = studentById(CURRENT_STUDENT_ID)!
  // Students only see quizzes the coordinator has approved.
  const visible = quizzes.filter(
    (q) =>
      q.batchId === me.batchId &&
      (q.status === "Published" || q.status === "Closed"),
  )
  const open = visible.filter(
    (q) => q.status === "Published" && q.opens <= TODAY && q.closes >= TODAY,
  )
  const upcoming = visible.filter(
    (q) => q.status === "Published" && q.opens > TODAY,
  )
  const past = visible.filter((q) => q.status === "Closed" || q.closes < TODAY)

  return (
    <>
      <PageHeader
        title="Quizzes"
        description="Open quizzes, upcoming ones and your past results."
      />
      {!visible.length && (
        <EmptyState
          icon={FileQuestion}
          title="No quizzes yet"
          description="Your trainer's quizzes appear here when they open."
        />
      )}
      <div className="grid gap-6">
        {open.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              Open now
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {open.map((q) => (
                <Card key={q.id} className="gap-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{q.title}</h3>
                    <StatusBadge status="Open" tone="success" />
                  </div>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3" /> {q.timeLimit} min
                    </span>
                    <span>
                      {q.questionIds.length} questions · {quizTotal(q)} marks
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="size-3" /> closes{" "}
                      {formatDate(q.closes, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </p>
                  <Button
                    className="w-fit"
                    nativeButton={false}
                    render={<Link href={`/student/quizzes/${q.id}`} />}
                  >
                    Open quiz
                  </Button>
                </Card>
              ))}
            </div>
          </section>
        )}
        {upcoming.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              Upcoming
            </h2>
            <ul className="grid gap-2">
              {upcoming.map((q) => (
                <li key={q.id} className="rounded-lg border p-3 text-sm">
                  {q.title} · opens{" "}
                  {formatDate(q.opens, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </li>
              ))}
            </ul>
          </section>
        )}
        {past.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              Past results
            </h2>
            <ul className="grid gap-2">
              {past.map((q) => {
                const mine = attemptsFor(q).find((a) => a.studentId === me.id)
                return (
                  <li
                    key={q.id}
                    className="flex items-center justify-between rounded-lg border p-3 text-sm"
                  >
                    <span>{q.title}</span>
                    <span className="font-semibold tabular-nums">
                      {mine?.score !== undefined
                        ? `${mine.score}/${quizTotal(q)}`
                        : "Not attempted"}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
