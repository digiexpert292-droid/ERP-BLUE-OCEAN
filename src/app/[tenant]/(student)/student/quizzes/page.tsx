import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { CalendarClock, Clock, FileQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myQuizzes, type MyQuiz } from "@/server/modules/lms/attempts"

export const metadata: Metadata = { title: "Quizzes" }

const day = (date: string) =>
  formatDate(date, { weekday: "short", day: "numeric", month: "short" })

export default function StudentQuizzesPage() {
  return (
    <>
      <PageHeader
        title="Quizzes"
        description="Open quizzes, upcoming ones and your past results."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizGroups />
      </Suspense>
    </>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h2>
  )
}

function OpenCard({ q }: { q: MyQuiz }) {
  const left = q.maxAttempts - q.attemptsUsed
  return (
    <Card className="gap-3 p-5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{q.title}</h3>
        <StatusBadge
          status={q.inProgress ? "In progress" : "Open"}
          tone={q.inProgress ? "info" : "success"}
        />
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3" /> {q.timeLimit} min
        </span>
        <span>{q.questions} questions</span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="size-3" /> closes {day(q.closes)}
        </span>
      </p>
      {q.score !== undefined && (
        <p className="text-sm">
          Last score:{" "}
          <span className="font-semibold tabular-nums">
            {q.score}/{q.max}
          </span>
        </p>
      )}
      <Button
        className="w-fit"
        variant={q.inProgress || left > 0 ? "default" : "outline"}
        nativeButton={false}
        render={<Link href={`/student/quizzes/${q.id}`} />}
      >
        {q.inProgress ? "Continue quiz" : left > 0 ? "Open quiz" : "See result"}
      </Button>
    </Card>
  )
}

async function QuizGroups() {
  const mine = await myQuizzes(await getContext())
  if (!mine.length)
    return (
      <EmptyState
        icon={FileQuestion}
        title="No quizzes yet"
        description="Your trainer's quizzes appear here when they open."
      />
    )
  const open = mine.filter((q) => q.state === "Open")
  const upcoming = mine.filter((q) => q.state === "Upcoming")
  const past = mine.filter((q) => q.state === "Closed").reverse()

  return (
    <div className="grid gap-6">
      {open.length > 0 && (
        <section>
          <Heading>Open now</Heading>
          <div className="grid gap-3 sm:grid-cols-2">
            {open.map((q) => (
              <OpenCard key={q.id} q={q} />
            ))}
          </div>
        </section>
      )}
      {upcoming.length > 0 && (
        <section>
          <Heading>Upcoming</Heading>
          <ul className="grid gap-2">
            {upcoming.map((q) => (
              <li key={q.id} className="rounded-lg border p-3 text-sm">
                {q.title} · opens {day(q.opens)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <Heading>Past results</Heading>
          <ul className="grid gap-2">
            {past.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/student/quizzes/${q.id}`}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm hover:bg-muted/50"
                >
                  <span>{q.title}</span>
                  <span className="font-semibold tabular-nums">
                    {q.score !== undefined
                      ? `${q.score}/${q.max}`
                      : q.attemptsUsed
                        ? "Submitted"
                        : "Not attempted"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
