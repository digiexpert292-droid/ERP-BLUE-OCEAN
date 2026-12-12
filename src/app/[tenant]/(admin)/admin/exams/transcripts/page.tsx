import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { TranscriptsTable } from "@/components/exams/transcripts-table"
import { getContext } from "@/server/context/context"
import { transcriptRows } from "@/server/modules/exams/transcripts"

export const metadata: Metadata = { title: "Transcripts" }

async function TranscriptsPageContent() {
  const rows = await transcriptRows(await getContext())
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

export default function TranscriptsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TranscriptsPageContent />
    </Suspense>
  )
}
