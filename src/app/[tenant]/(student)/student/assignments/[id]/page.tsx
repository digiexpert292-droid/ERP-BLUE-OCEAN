import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { SubmitPanel } from "@/components/lms/submit-panel"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myAssignment } from "@/server/modules/lms/submissions"

export const metadata: Metadata = { title: "Assignment" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Only published work of the student's own batches opens.
  const a = await myAssignment(await getContext(), id)
  if (!a) notFound()
  return (
    <>
      <BackButton href="/student/assignments" label="Assignments" />
      <PageHeader
        className="mt-2"
        title={a.title}
        description={`${a.unit} · due ${formatDate(a.due, { weekday: "long", day: "numeric", month: "long" })} by 11:59 pm`}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="h-fit">
          <CardContent className="grid gap-3">
            <h2 className="font-semibold">Instructions</h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
              {a.instructions || "No instructions."}
            </p>
            <p className="text-sm">
              Maximum marks: <span className="font-medium">{a.maxMarks}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {a.allowLate
                ? `Late work is accepted${a.latePenaltyPercent ? ` with ${a.latePenaltyPercent}% off` : ""}.`
                : "Late work is not accepted."}
            </p>
          </CardContent>
        </Card>
        <SubmitPanel assignment={a} />
      </div>
    </>
  )
}

export default function StudentAssignmentPage({
  params,
}: PageProps<"/[tenant]/student/assignments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
