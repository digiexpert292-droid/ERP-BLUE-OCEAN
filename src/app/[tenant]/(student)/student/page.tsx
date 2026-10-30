import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarCheck,
  Clock,
  CreditCard,
  FileQuestion,
  Megaphone,
  NotebookPen,
  Video,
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
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/documents"
import {
  batchById,
  courseById,
  intakeById,
  programmeOf,
  roomById,
} from "@/lib/mock/academics"
import { announcements } from "@/lib/mock/communication"
import { exams, resultsFor } from "@/lib/mock/exams"
import { feeSummaryFor } from "@/lib/mock/finance"
import { assignments, quizzes, submissionsFor } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById, trainerById } from "@/lib/mock/people"
import { NOW_TIME, sessionsForBatch } from "@/lib/mock/sessions"
import { formatMoney } from "@/lib/format"
import { TODAY, formatDate, minutes } from "@/lib/time"

export const metadata: Metadata = { title: "Dashboard" }

const short = (d: string) => formatDate(d, { day: "numeric", month: "short" })

export default function StudentDashboard() {
  const me = studentById(CURRENT_STUDENT_ID)!
  const batch = batchById(me.batchId)
  const course = courseById(batch.courseId)
  const fee = feeSummaryFor(me)
  const due = fee.nextDue

  const next = sessionsForBatch(batch.id).find(
    (s) =>
      (s.status === "Live" || s.status === "Scheduled") &&
      (s.date > TODAY ||
        (s.date === TODAY && minutes(s.end) > minutes(NOW_TIME))),
  )
  const startsIn =
    next && next.date === TODAY ? minutes(next.start) - minutes(NOW_TIME) : null

  const work = assignments
    .filter((a) => a.batchId === batch.id && a.status === "Published")
    .filter(
      (a) =>
        submissionsFor(a).find((s) => s.studentId === me.id)?.status ===
        "Not submitted",
    )
  const openQuizzes = quizzes.filter(
    (q) =>
      q.batchId === batch.id &&
      q.status === "Published" &&
      q.opens <= TODAY &&
      q.closes >= TODAY,
  )
  const nextExam = exams.find((e) => e.batchId === batch.id && e.date >= TODAY)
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

  const news = announcements
    .filter(
      (a) =>
        a.status === "Sent" &&
        (a.audience.kind === "Everyone" ||
          (a.audience.kind === "Role" && a.audience.value === "Students") ||
          (a.audience.kind === "Batch" && a.audience.value === batch.code) ||
          (a.audience.kind === "Course" && a.audience.value === course.name)),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || b.sendAt.localeCompare(a.sendAt),
    )
    .slice(0, 3)
  const marks = resultsFor(me)
    .filter((r) => r.published)
    .reverse()
    .slice(0, 4)
  const low = me.attendance > 0 && me.attendance < 75

  return (
    <>
      <PageHeader
        title={`Welcome back, ${me.name.split(" ")[0]}`}
        description={`${programmeOf(course.id).short} · ${batch.code} · ${intakeById(batch.intakeId).name} intake`}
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
                {next.date === TODAY ? "today" : short(next.date)} {next.start}{" "}
                PKT
              </p>
              <p className="mt-1 text-lg font-semibold">{next.topic}</p>
              <p className="text-sm text-white/70">
                {trainerById(next.trainerId ?? "")?.name ?? "Trainer"} ·{" "}
                {roomById(next.roomId).name}
                {startsIn !== null &&
                  startsIn > 0 &&
                  ` · starts in ${startsIn} min`}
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
          value={me.attendance ? `${me.attendance}%` : "—"}
          icon={CalendarCheck}
          tone={low ? "danger" : "success"}
          hint={low ? "below 75% limit" : "keep it above 75%"}
        />
        <StatCard
          label="Pending work"
          value={String(work.length)}
          icon={NotebookPen}
          tone="ocean"
          hint={work[0] ? `next due ${short(work[0].due)}` : "all caught up"}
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
          value={
            due
              ? formatMoney(due.amount + due.lateFee - due.paid, fee.currency)
              : "—"
          }
          icon={CreditCard}
          tone={
            due?.status === "Overdue" ? "danger" : due ? "warning" : "success"
          }
          hint={
            due
              ? `${due.label.toLowerCase()} · ${short(due.due)}`
              : "all fees paid"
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
                        p.due === TODAY
                          ? "Due today"
                          : p.type === "Exam"
                            ? "Upcoming"
                            : "Pending"
                      }
                      tone={
                        p.due === TODAY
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
                  Nothing due right now.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Announcements</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {news.map((a) => (
              <div key={a.id} className="flex gap-3">
                <Megaphone className="mt-0.5 size-4 shrink-0 text-ocean-500" />
                <div>
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(a.sendAt.slice(0, 10), {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {a.author}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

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
