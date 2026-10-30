import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, ClipboardCheck, PenLine, Scale } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExamSchedule } from "@/components/exams/exam-schedule"
import { batches, courseById, roomById, rooms } from "@/lib/mock/academics"
import { candidatesFor, exams, resultSheets } from "@/lib/mock/exams"
import { staff, trainers } from "@/lib/mock/people"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "Exam schedule" }

export default function ExamsPage() {
  const running = batches.filter((b) => b.status !== "Completed")
  const upcoming = exams.filter((e) => e.status === "Scheduled")
  const twoWeeks = upcoming.filter((e) => e.date <= addDays(TODAY, 14))
  return (
    <>
      <PageHeader
        title="Exam schedule"
        description="End-of-unit exams with rooms and invigilators. Marks feed the unit result sheets."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/exams/grade-rules" />}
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
          value={String(exams.filter((e) => e.status === "Marking").length)}
          icon={PenLine}
          tone="warning"
        />
        <StatCard
          label="Results to approve"
          value={String(
            resultSheets.filter((s) => s.status === "Pending approval").length,
          )}
          icon={ClipboardCheck}
          tone="danger"
        />
        <StatCard
          label="Exams this year"
          value={String(exams.length)}
          icon={ClipboardCheck}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ExamSchedule
            initial={exams.map((e) => ({
              id: e.id,
              batchId: e.batchId,
              batch: batches.find((b) => b.id === e.batchId)!.code,
              unit: e.unit,
              unitNo: e.unitNo,
              type: e.type,
              date: e.date,
              start: e.start,
              end: e.end,
              roomId: e.roomId,
              room: roomById(e.roomId)?.name ?? e.roomId,
              invigilators: e.invigilators,
              candidates: candidatesFor(e.batchId).length,
              status: e.status,
            }))}
            batches={running.map((b) => ({
              id: b.id,
              code: b.code,
              units: courseById(b.courseId).units,
              roomId: b.roomId,
              candidates: candidatesFor(b.id).length,
            }))}
            rooms={rooms.map((r) => ({ id: r.id, name: r.name }))}
            people={[
              ...trainers.map((t) => t.name),
              ...staff
                .filter((s) =>
                  ["Academics", "Front desk", "Management"].includes(
                    s.department,
                  ),
                )
                .map((s) => s.name),
            ]}
          />
        </CardContent>
      </Card>
    </>
  )
}
