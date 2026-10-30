import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { SubmitPanel } from "@/components/lms/submit-panel"
import { assignmentById, assignments, submissionsFor } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { formatDate } from "@/lib/time"

const myBatch = () => studentById(CURRENT_STUDENT_ID)!.batchId

export function generateStaticParams() {
  return assignments
    .filter((a) => a.batchId === myBatch() && a.status !== "Draft")
    .map((a) => ({ id: a.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/student/assignments/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: assignmentById(id)?.title ?? "Assignment" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = assignmentById(id)
  if (!a || a.batchId !== myBatch() || a.status === "Draft") notFound()
  const sub = submissionsFor(a).find((s) => s.studentId === CURRENT_STUDENT_ID)!
  return (
    <>
      <BackButton href="/student/assignments" label="Assignments" />
      <PageHeader
        className="mt-2"
        title={a.title}
        description={`${a.unit} · due ${formatDate(a.due, { weekday: "long", day: "numeric", month: "long" })}`}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card className="h-fit">
          <CardContent className="grid gap-3">
            <h2 className="font-semibold">Instructions</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {a.instructions}
            </p>
            <p className="text-sm">
              Maximum marks: <span className="font-medium">{a.maxMarks}</span>
            </p>
          </CardContent>
        </Card>
        <SubmitPanel
          submission={sub}
          due={a.due}
          closed={a.status === "Closed"}
          maxMarks={a.maxMarks}
        />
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
