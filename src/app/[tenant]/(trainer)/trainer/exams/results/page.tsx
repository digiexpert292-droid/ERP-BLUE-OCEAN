import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { ResultSheetsList } from "@/components/exams/results"
import { getContext } from "@/server/context/context"
import { resultSheetCards } from "@/server/modules/exams/results"

export const metadata: Metadata = { title: "Exam results" }

async function Content() {
  return (
    <ResultSheetsList
      sheets={await resultSheetCards(await getContext())}
      base="/trainer/exams"
    />
  )
}

export default function TrainerResultsPage() {
  return (
    <>
      <PageHeader
        title="Exam results"
        description="Result sheets of your batches: you send them, the coordinator approves, then students see them."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
