import type { Metadata } from "next"
import { Suspense } from "react"
import { Users } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PrintButton } from "@/components/shared/print-button"
import { examsFor, MyResults } from "@/components/exams/my-results"
import { getContext } from "@/server/context/context"
import { myResults, upcomingExams } from "@/server/modules/exams/transcripts"

export const metadata: Metadata = { title: "Results" }

async function ChildrenResults() {
  const ctx = await getContext()
  const [children, upcoming] = await Promise.all([
    myResults(ctx),
    upcomingExams(ctx, { days: 90 }),
  ])
  if (!children.length)
    return (
      <EmptyState
        icon={Users}
        title="No children linked"
        description="Ask the front desk to link your children and turn on parent portal access."
      />
    )
  return (
    <div className="grid gap-10">
      {children.map((c) => (
        <section key={`${c.student.id}-${c.courseId}`} className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {c.student.name}{" "}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {c.student.studentNo}
              </span>
              <span className="block text-sm font-normal text-muted-foreground">
                {c.course}
              </span>
            </h2>
            <PrintButton
              targetId={`result-${c.student.id}-${c.courseId}`}
              label="Print"
            />
          </div>
          <MyResults
            data={c}
            upcoming={examsFor(c, upcoming)}
            printId={`result-${c.student.id}-${c.courseId}`}
          />
        </section>
      ))}
    </div>
  )
}

export default function ParentResultsPage() {
  return (
    <>
      <PageHeader title="Results" description="Published unit results." />
      <Suspense fallback={<DetailSkeleton />}>
        <ChildrenResults />
      </Suspense>
    </>
  )
}
