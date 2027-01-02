import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ExamMarksEntry } from "@/components/exams/exam-marks-entry"
import { getContext } from "@/server/context/context"
import { examMarkSheets } from "@/server/modules/exams/marks"

export const metadata: Metadata = { title: "Exam marks" }

async function Content() {
  const entry = await examMarkSheets(await getContext())
  return <ExamMarksEntry {...entry} base="/trainer/exams" />
}

export default function TrainerExamMarksPage() {
  return (
    <>
      <PageHeader
        title="Exam marks"
        description="Enter exam marks from the exam day on, mark absentees, and send the results for approval."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
