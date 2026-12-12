import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { AssignmentView } from "@/components/lms/assignment-pages"

export const metadata: Metadata = { title: "Assignment" }

export default function TrainerAssignmentPage({
  params,
}: PageProps<"/[tenant]/trainer/assignments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <AssignmentView params={params} portal="trainer" />
    </Suspense>
  )
}
