import type { Metadata } from "next"
import { Award, BookCheck, CalendarClock, Hourglass } from "lucide-react"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { TranscriptView } from "@/components/exams/documents"
import { PrintButton } from "@/components/shared/print-button"
import { examRoomName, exams, overallAward, resultsFor } from "@/lib/mock/exams"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { TODAY, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Results" }

export default function StudentResultsPage() {
  const s = studentById(CURRENT_STUDENT_ID)!
  const all = resultsFor(s)
  const award = overallAward(s)
  const checking = all.filter((r) => !r.published).length
  const upcoming = exams.filter(
    (e) => e.batchId === s.batchId && e.date >= TODAY,
  )

  return (
    <>
      <PageHeader
        title="Results"
        description="Published unit results. Print your result card or save it as PDF."
        actions={
          <PrintButton targetId="my-result-card" label="Print result card" />
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Units passed"
          value={`${award.passedUnits} / ${award.totalUnits}`}
          icon={BookCheck}
          tone="success"
        />
        <StatCard
          label="Credits"
          value={`${award.creditsEarned} / ${award.totalCredits}`}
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
            upcoming[0]
              ? formatDate(upcoming[0].date, { day: "numeric", month: "short" })
              : "—"
          }
          icon={CalendarClock}
          tone="warning"
          hint={upcoming[0] ? upcoming[0].unit : "none scheduled"}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div id="my-result-card">
          <TranscriptView student={s} kind="result-card" />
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
                    Unit {e.unitNo}: {e.unit}
                  </p>
                  <p className="text-muted-foreground">
                    {formatDate(e.date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    · {e.start}–{e.end} PKT · {examRoomName(e)}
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
