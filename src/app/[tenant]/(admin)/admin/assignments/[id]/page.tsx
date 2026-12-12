import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { AssignmentView } from "@/components/lms/assignment-pages"

export const metadata: Metadata = { title: "Assignment" }

export default function AssignmentPage({
  params,
}: PageProps<"/[tenant]/admin/assignments/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <AssignmentView params={params} portal="admin" />
    </Suspense>
  )
}
