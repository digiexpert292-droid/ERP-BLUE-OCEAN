import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, ClipboardCheck, PenLine, Scale } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExamSchedule } from "@/components/exams/exam-schedule"
import { addDays, campusClock, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import {
  examOptions,
  listExams,
  pendingResultCount,
} from "@/server/modules/exams/exams"

export const metadata: Metadata = { title: "Exam schedule" }

async function ExamsPageContent() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, options, pending] = await Promise.all([
    listExams(ctx),
    examOptions(ctx),
    pendingResultCount(ctx),
  ])
  const now = campusClock(new Date()).time
  const upcoming = rows.filter(
    (e) =>
      e.status === "Scheduled" &&
      (e.date > today || (e.date === today && e.end > now)),
  )
  const twoWeeks = upcoming.filter((e) => e.date <= addDays(today, 14))
  return (
    <>
      <PageHeader
        title="Exam schedule"
        description="End-of-unit exams with rooms and invigilators. Marks feed the unit result sheets."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/settings/grading" />}
          >
            <Scale /> Grade rules
          </Button>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Upcoming exams"
          value={String(upcoming.length)}
          icon={CalendarClock}
          tone="ocean"
          hint={`${twoWeeks.length} in the next 14 days`}
        />
        <StatCard
          label="Being marked"
          value={String(rows.filter((e) => e.status === "Marking").length)}
          icon={PenLine}
          tone="warning"
        />
        <StatCard
          label="Results to approve"
          value={String(pending)}
          icon={ClipboardCheck}
          tone="danger"
        />
        <StatCard
          label="Exams scheduled"
          value={String(rows.filter((e) => e.status !== "Cancelled").length)}
          icon={ClipboardCheck}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ExamSchedule rows={rows} today={today} options={options} />
        </CardContent>
      </Card>
    </>
  )
}

export default function ExamsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ExamsPageContent />
    </Suspense>
  )
}
