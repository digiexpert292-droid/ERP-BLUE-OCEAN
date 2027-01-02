import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { ExamSchedule } from "@/components/exams/exam-schedule"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listExams } from "@/server/modules/exams/exams"

export const metadata: Metadata = { title: "Exams" }

async function Content() {
  const rows = await listExams(await getContext())
  if (!rows.length)
    return (
      <EmptyState
        title="No exams yet"
        description="Exams show here once the office schedules one for your batch or asks you to invigilate."
      />
    )
  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        <ExamSchedule
          rows={rows}
          today={campusToday()}
          options={{ batches: [], rooms: [], people: [], canEdit: false }}
          base="/trainer/exams"
        />
      </CardContent>
    </Card>
  )
}

export default function TrainerExamsPage() {
  return (
    <>
      <PageHeader
        title="Exams"
        description="Exams of your batches and those you invigilate."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
