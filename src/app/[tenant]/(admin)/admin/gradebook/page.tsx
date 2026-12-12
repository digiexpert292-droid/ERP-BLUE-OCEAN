import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { GradebookGrid } from "@/components/lms/gradebook-grid"
import { getContext } from "@/server/context/context"
import { gradebooks } from "@/server/modules/lms/gradebook"

export const metadata: Metadata = { title: "Gradebook" }

async function Books() {
  return <GradebookGrid books={await gradebooks(await getContext())} />
}

export default function GradebookPage() {
  return (
    <>
      <PageHeader
        title="Gradebook"
        description="Every mark per batch, weighted by category. Click a mark to change it with a reason."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Books />
      </Suspense>
    </>
  )
}
