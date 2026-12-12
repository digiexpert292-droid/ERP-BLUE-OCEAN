import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarCheck,
  Clock,
  CreditCard,
  FileQuestion,
  NotebookPen,
  Video,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/exam-ui"
import { LatestAnnouncements } from "@/components/communication/latest-announcements"
import { listAnnouncements } from "@/server/modules/comms/announcements"
import { myResults, upcomingExams } from "@/server/modules/exams/transcripts"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { ownStudentFees } from "@/server/modules/fees/stats"
import { studentAttendance } from "@/server/modules/schedule/attendance-stats"
import { ownStudent } from "@/server/modules/students/own"
import { studentLearning } from "@/server/modules/lms/stats"
import { listSessions } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Dashboard" }

const short = (d: string) => formatDate(d, { day: "numeric", month: "short" })

async function StudentDashboardContent() {
  const ctx = await getContext()
  const today = campusToday()
  const [upcoming, me, [fee], learning, [mine], exams, sent] =
    await Promise.all([
      listSessions(ctx, { from: today, to: addDays(today, 13) }),
      ownStudent(ctx),
      ownStudentFees(ctx),
      studentLearning(ctx),
      myResults(ctx),
      upcomingExams(ctx, { days: 90 }),
      listAnnouncements(ctx),
    ])
  const due = fee?.nextDue ?? null
  const next = upcoming.find(
    (s) => s.status === "Live" || s.status === "Scheduled",
  )
  const attendance = me ? (await studentAttendance(ctx, me.id)).rate : null

  // Assignments, quizzes and progress come from the database.
  const { dueSoon: work, openQuizzes, progress } = learning
  const nextExam = exams[0]
  const todo = [
    ...work.map((a) => ({
      key: a.id,
      title: a.title,
      type: "Assignment",
      due: a.due,
      href: `/student/assignments/${a.id}`,
    })),
    ...openQuizzes.map((q) => ({
      key: q.id,
      title: q.title,
      type: "Quiz",
      due: q.closes,
      href: `/student/quizzes/${q.id}`,
    })),
    ...(nextExam
      ? [
          {
            key: nextExam.id,
            title: `${nextExam.unit} exam`,
            type: "Exam",
            due: nextExam.date,
            href: "/student/results",
          },
        ]
      : []),
  ].sort((a, b) => a.due.localeCompare(b.due))

  // Sent announcements addressed to this student, pinned first.
  const news = sent.filter((a) => a.status === "Sent").slice(0, 3)
  const marks = (mine?.results ?? []).slice().reverse().slice(0, 4)
  const low = attendance !== null && attendance < 75

  return (
    <>
      <PageHeader
        title={me ? `Welcome back, ${me.name.split(" ")[0]}` : "Welcome"}
        description={
          me?.batch
            ? `${me.batch.programme} · ${me.batch.code} · ${me.batch.intake} intake`
            : "You are not enrolled in a batch yet."
        }
      />

      {next && (
        <Card className="overflow-hidden border-0 bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 text-white">
          <CardContent className="flex flex-col gap-4 py-2 sm:flex-row sm:items-center">
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10">
              <Video className="size-6 text-wave-400" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium tracking-wider text-wave-400 uppercase">
                {next.status === "Live" ? "Live now" : "Next class"} ·{" "}
                {next.date === today ? "today" : short(next.date)} {next.start}
              </p>
              <p className="mt-1 text-lg font-semibold">{next.topic}</p>
              <p className="text-sm text-white/70">
                {next.trainers.join(", ") || "Trainer"} · {next.room}
              </p>
            </div>
            {next.joinUrl && (
              <Button
                className="bg-wave-400 text-navy-950 hover:bg-wave-400/90"
                nativeButton={false}
                render={
                  <a href={next.joinUrl} target="_blank" rel="noreferrer" />
                }
              >
                <Video /> Join class
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={attendance === null ? "—" : `${attendance}%`}
          icon={CalendarCheck}
          tone={low ? "danger" : "success"}
          hint={low ? "below 75% limit" : "keep it above 75%"}
        />
        <StatCard
          label="Pending work"
          value={String(work.length)}
          icon={NotebookPen}
          tone="ocean"
          hint={work[0] ? `next due ${short(work[0].due)}` : "nothing due this week"}
        />
        <StatCard
          label="Open quizzes"
          value={String(openQuizzes.length)}
          icon={FileQuestion}
          tone="success"
          hint={
            openQuizzes[0]
              ? `closes ${short(openQuizzes[0].closes)}`
              : "none open"
          }
        />
        <StatCard
          label="Fee due"
          value={due ? formatMoney(due.amount, due.currency) : "—"}
          icon={CreditCard}
          tone={
            fee?.status === "Overdue" ? "danger" : due ? "warning" : "success"
          }
          hint={
            due
              ? `${due.label.toLowerCase()} · ${short(due.dueOn)}`
              : fee?.invoices.length
                ? "all fees paid"
                : "no fees yet"
          }
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>To do</CardTitle>
            <CardDescription>Assignments, quizzes and exams</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {todo.map((p) => (
                <li key={p.key}>
                  <Link
                    href={p.href}
                    className="flex items-center gap-3 py-3 hover:text-ocean-600 dark:hover:text-wave-400"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-wave-100 text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                      {p.type === "Quiz" ? (
                        <FileQuestion className="size-4" />
                      ) : (
                        <NotebookPen className="size-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {p.title}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" /> {p.type} · {short(p.due)}
                      </span>
                    </span>
                    <StatusBadge
                      status={
                        p.due === today
                          ? "Due today"
                          : p.type === "Exam"
                            ? "Upcoming"
                            : "Pending"
                      }
                      tone={
                        p.due === today
                          ? "danger"
                          : p.type === "Exam"
                            ? "info"
                            : "warning"
                      }
                    />
                  </Link>
                </li>
              ))}
              {!todo.length && (
                <li className="py-3 text-sm text-muted-foreground">
                  Nothing due this week.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Announcements</CardTitle>
          </CardHeader>
          <CardContent>
            <LatestAnnouncements items={news} />
          </CardContent>
        </Card>
      </div>

      {progress.length > 0 && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>My progress</CardTitle>
            <CardDescription>Lessons completed per course</CardDescription>
            <CardAction>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/student/courses" />}
              >
                My courses
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {progress.map((c) => (
              <Link
                key={c.id}
                href={`/student/courses/${c.id}`}
                className="grid gap-2 hover:text-ocean-600 dark:hover:text-wave-400"
              >
                <span className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {c.percent}%
                  </span>
                </span>
                <Progress value={c.percent} />
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Latest results</CardTitle>
          <CardDescription>Published by your coordinator</CardDescription>
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/student/results" />}
            >
              All results
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {marks.length ? (
            <ul className="divide-y">
              {marks.map((m) => (
                <li
                  key={m.unit}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <span className="text-sm">
                    Unit {m.unitNo} · {m.unit}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {m.score}%
                    </span>
                    <StatusBadge status={m.grade} tone={gradeTone[m.grade]} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No results yet
              {nextExam
                ? ` — your first exam is on ${short(nextExam.date)}`
                : ""}
              .
            </p>
          )}
        </CardContent>
      </Card>
    </>
  )
}

export default function StudentDashboard() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StudentDashboardContent />
    </Suspense>
  )
}
