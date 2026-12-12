import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { CalendarCheck, CalendarDays, CreditCard, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LatestAnnouncements } from "@/components/communication/latest-announcements"
import { ChildHeading, NoChildren } from "@/components/parent/children"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listAnnouncements } from "@/server/modules/comms/announcements"
import { myResults } from "@/server/modules/exams/transcripts"
import { ownStudentFees } from "@/server/modules/fees/stats"
import {
  LOW_ATTENDANCE_LIMIT as LOW,
  studentAttendance,
} from "@/server/modules/schedule/attendance-stats"
import { listSessions } from "@/server/modules/schedule/sessions"
import { ownChildren } from "@/server/modules/students/own"

export const metadata: Metadata = { title: "Parent dashboard" }

const short = (d: string) => formatDate(d, { day: "numeric", month: "short" })

async function Dashboard() {
  const ctx = await getContext()
  const today = campusToday()
  const [children, fees, results, sessions, sent] = await Promise.all([
    ownChildren(ctx),
    ownStudentFees(ctx),
    myResults(ctx),
    listSessions(ctx, { from: today, to: addDays(today, 13) }),
    listAnnouncements(ctx),
  ])
  if (!children.length) return <NoChildren />
  const attendance = await Promise.all(
    children.map((c) => studentAttendance(ctx, c.id)),
  )
  const news = sent.filter((a) => a.status === "Sent").slice(0, 4)

  return (
    <>
      <div className="grid gap-8">
        {children.map((c, i) => {
          const rate = attendance[i].rate
          const fee = fees.find((f) => f.studentId === c.id)
          const due = fee?.nextDue ?? null
          const latest = results
            .find((r) => r.student.id === c.id)
            ?.results.at(-1)
          const next = sessions.find(
            (s) =>
              s.batchId === c.batch?.id &&
              (s.status === "Live" || s.status === "Scheduled"),
          )
          return (
            <section key={c.id} className="grid gap-4">
              <ChildHeading child={c} />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Attendance"
                  value={rate === null ? "—" : `${rate}%`}
                  icon={CalendarCheck}
                  tone={rate !== null && rate < LOW ? "danger" : "success"}
                  hint={
                    rate === null
                      ? "no classes marked yet"
                      : rate < LOW
                        ? `below the ${LOW}% limit`
                        : `${LOW}% needed for exams`
                  }
                />
                <StatCard
                  label="Next class"
                  value={next ? short(next.date) : "—"}
                  icon={CalendarDays}
                  tone="ocean"
                  hint={
                    next ? `${next.start} · ${next.topic}` : "none scheduled"
                  }
                />
                <StatCard
                  label="Fee due"
                  value={due ? formatMoney(due.amount, due.currency) : "—"}
                  icon={CreditCard}
                  tone={
                    fee?.status === "Overdue"
                      ? "danger"
                      : due
                        ? "warning"
                        : "success"
                  }
                  hint={
                    due
                      ? `${due.label.toLowerCase()} · ${short(due.dueOn)}`
                      : fee?.invoices.length
                        ? "all fees paid"
                        : "no fees yet"
                  }
                />
                <StatCard
                  label="Latest result"
                  value={latest ? latest.grade : "—"}
                  icon={FileText}
                  hint={
                    latest
                      ? `Unit ${latest.unitNo} · ${latest.score}%`
                      : "no results published yet"
                  }
                />
              </div>
            </section>
          )
        })}
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Announcements</CardTitle>
          <CardAction>
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/parent/circulars" />}
            >
              View all
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          <LatestAnnouncements items={news} />
        </CardContent>
      </Card>
    </>
  )
}

export default function ParentDashboard() {
  return (
    <>
      <PageHeader
        title="Parent dashboard"
        description="Attendance, classes, fees and results for your children."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  )
}
