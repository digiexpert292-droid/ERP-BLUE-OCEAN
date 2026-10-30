import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { AssignmentDetail } from "@/components/lms/assignment-detail"
import { assignmentById, assignments } from "@/lib/mock/lms"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

const mine = () => batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)

export function generateStaticParams() {
  return assignments
    .filter((a) => mine().includes(a.batchId))
    .map((a) => ({ id: a.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/trainer/assignments/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: assignmentById(id)?.title ?? "Assignment" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = assignmentById(id)
  if (!a || !mine().includes(a.batchId)) notFound()
  const canMark =
    users.find((u) => u.id === "U-007")?.switches?.["marks.edit"] ?? true
  return <AssignmentDetail assignment={a} portal="trainer" canMark={canMark} />
}

export default function TrainerAssignmentPage({
  params,
}: PageProps<"/[tenant]/trainer/assignments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
