import { Award, BookCheck, CalendarClock, Hourglass } from "lucide-react"
import { Card } from "@/components/ui/card"
import { StatCard } from "@/components/shared/stat-card"
import { TranscriptView } from "@/components/exams/documents"
import { formatDate } from "@/lib/time"
import type { ExamRow } from "@/server/modules/exams/exams"
import type { Transcript } from "@/server/modules/exams/transcripts"
import { sittingName, type UnitResult } from "@/lib/exam-rules"

/** The exams ahead that this student sits on this course. */
export const examsFor = (data: Transcript, upcoming: ExamRow[]) =>
  upcoming.filter(
    (e) =>
      data.batches.includes(e.batch) &&
      (!e.forStudents || e.forStudents.includes(data.student.id)),
  )

/** One student's results on one course: standing, result card and upcoming exams. */
export function MyResults({
  data,
  upcoming,
  printId,
}: {
  data: Transcript & { all: UnitResult[] }
  upcoming: ExamRow[]
  printId: string
}) {
  const checking = data.all.filter((r) => !r.published).length
  const next = upcoming[0]
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Units passed"
          value={`${data.award.passedUnits} / ${data.award.totalUnits}`}
          icon={BookCheck}
          tone="success"
        />
        <StatCard
          label="Credits"
          value={`${data.award.creditsEarned} / ${data.totalCredits}`}
          icon={Award}
          tone="ocean"
        />
        <StatCard
          label="Being checked"
          value={String(checking)}
          icon={Hourglass}
          hint="results waiting for approval"
        />
        <StatCard
          label="Next exam"
          value={
            next
              ? formatDate(next.date, { day: "numeric", month: "short" })
              : "—"
          }
          icon={CalendarClock}
          tone="warning"
          hint={next ? sittingName(next) : "none scheduled"}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div id={printId}>
          <TranscriptView transcript={data} kind="result-card" />
        </div>
        <Card className="h-fit gap-0 py-0">
          <div className="border-b p-4">
            <h2 className="font-semibold">Upcoming exams</h2>
          </div>
          {upcoming.length ? (
            <ul className="divide-y">
              {upcoming.map((e) => (
                <li key={e.id} className="p-4 text-sm">
                  <p className="font-medium">
                    Unit {e.unitNo}: {sittingName(e)}
                  </p>
                  <p className="text-muted-foreground">
                    {formatDate(e.date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {e.start}–{e.end} · {e.room}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {e.type} exam · {e.weight}% of the unit result
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">
              No exams scheduled yet.
            </p>
          )}
        </Card>
      </div>
    </>
  )
}
