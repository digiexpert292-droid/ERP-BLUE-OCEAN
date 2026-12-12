import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { AssignmentsList } from "@/components/lms/assignment-pages"

export const metadata: Metadata = { title: "Assignments" }

export default function TrainerAssignmentsPage() {
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Set work for your batches, collect submissions and mark them."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <AssignmentsList portal="trainer" />
      </Suspense>
    </>
  )
}
