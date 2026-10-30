import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { TranscriptsTable } from "@/components/exams/transcripts-table"
import { batchById, programmeOf } from "@/lib/mock/academics"
import { overallAward } from "@/lib/mock/exams"
import { students } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Transcripts" }

export default function TranscriptsPage() {
  const rows = students
    .filter((s) => s.status !== "Enrolled" && s.status !== "Withdrawn")
    .map((s) => {
      const batch = batchById(s.batchId)
      const a = overallAward(s)
      return {
        id: s.id,
        name: s.name,
        batch: batch.code,
        programme: programmeOf(batch.courseId).short,
        units: `${a.passedUnits} / ${a.totalUnits}`,
        credits: a.creditsEarned,
        average: a.average,
        award: a.award ?? "In progress",
      }
    })
  return (
    <>
      <PageHeader
        title="Transcripts & result cards"
        description="Published results only. Open a student to print the transcript or result card (save as PDF from the print dialog)."
      />
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <TranscriptsTable
            data={rows}
            programmes={[...new Set(rows.map((r) => r.programme))]}
            batches={[...new Set(rows.map((r) => r.batch))]}
          />
        </CardContent>
      </Card>
    </>
  )
}
