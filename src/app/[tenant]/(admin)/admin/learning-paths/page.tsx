import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { PathBuilder } from "@/components/lms/path-builder"
import { getContext } from "@/server/context/context"
import { listPaths, pathCourses } from "@/server/modules/engagement/paths"

export const metadata: Metadata = { title: "Learning paths" }

async function Builder() {
  const ctx = await getContext()
  const [paths, courses] = await Promise.all([listPaths(ctx), pathCourses(ctx)])
  return <PathBuilder initial={paths} courses={courses} />
}

export default function LearningPathsPage() {
  return (
    <>
      <PageHeader
        title="Learning paths"
        description="Chains of courses that lead to a path certificate. Optional courses don't block the certificate."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Builder />
      </Suspense>
    </>
  )
}
