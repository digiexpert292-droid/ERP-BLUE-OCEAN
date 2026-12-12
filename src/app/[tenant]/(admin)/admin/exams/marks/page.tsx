import type { Metadata } from "next"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ExamMarksEntry } from "@/components/exams/exam-marks-entry"
import { getContext } from "@/server/context/context"
import { examMarkSheets } from "@/server/modules/exams/marks"

export const metadata: Metadata = { title: "Exam marks entry" }

async function Entry() {
  const entry = await examMarkSheets(await getContext())
  return <ExamMarksEntry {...entry} />
}

export default function ExamMarksPage() {
  return (
    <>
      <PageHeader
        title="Exam marks entry"
        description="Enter exam marks, mark absentees, and send the unit result sheet for coordinator approval."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Entry />
      </Suspense>
    </>
  )
}
