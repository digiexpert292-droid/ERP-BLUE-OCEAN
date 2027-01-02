import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PrintButton } from "@/components/shared/print-button"
import { examsFor, MyResults } from "@/components/exams/my-results"
import { getContext } from "@/server/context/context"
import { myResults, upcomingExams } from "@/server/modules/exams/transcripts"

export const metadata: Metadata = { title: "Results" }

async function Content() {
  const ctx = await getContext()
  const [mine, upcoming] = await Promise.all([
    myResults(ctx),
    upcomingExams(ctx, { days: 90 }),
  ])
  if (!mine.length)
    return (
      <EmptyState
        title="No results yet"
        description="Your results appear here once they are published."
      />
    )
  return (
    <div className="grid gap-10">
      {mine.map((c) => (
        <section key={c.courseId}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{c.course}</h2>
            <PrintButton
              targetId={`result-${c.courseId}`}
              label="Print result card"
            />
          </div>
          <MyResults
            data={c}
            upcoming={examsFor(c, upcoming)}
            printId={`result-${c.courseId}`}
          />
        </section>
      ))}
    </div>
  )
}

export default function StudentResultsPage() {
  return (
    <>
      <PageHeader
        title="Results"
        description="Published unit results. Print your result card or save it as PDF."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
