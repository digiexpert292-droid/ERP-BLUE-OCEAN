import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PrintButton } from "@/components/shared/print-button"
import { MyResults } from "@/components/exams/my-results"
import { getContext } from "@/server/context/context"
import { myResults, upcomingExams } from "@/server/modules/exams/transcripts"

export const metadata: Metadata = { title: "Results" }

async function Content() {
  const ctx = await getContext()
  const [mine, upcoming] = await Promise.all([
    myResults(ctx),
    upcomingExams(ctx, { days: 90 }),
  ])
  const data = mine[0]
  if (!data)
    return (
      <EmptyState
        title="No results yet"
        description="Your results appear here once they are published."
      />
    )
  return <MyResults data={data} upcoming={upcoming} printId="my-result-card" />
}

export default function StudentResultsPage() {
  return (
    <>
      <PageHeader
        title="Results"
        description="Published unit results. Print your result card or save it as PDF."
        actions={
          <PrintButton targetId="my-result-card" label="Print result card" />
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
