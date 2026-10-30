import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { AssignmentDetail } from "@/components/lms/assignment-detail"
import { assignmentById, assignments } from "@/lib/mock/lms"

export function generateStaticParams() {
  return assignments.map((a) => ({ id: a.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/assignments/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: assignmentById(id)?.title ?? "Assignment" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const a = assignmentById(id)
  if (!a) notFound()
  return <AssignmentDetail assignment={a} portal="admin" />
}

export default function AssignmentPage({
  params,
}: PageProps<"/[tenant]/admin/assignments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
