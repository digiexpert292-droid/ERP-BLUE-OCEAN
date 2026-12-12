import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { CourseContent } from "@/components/lms/course-content"

export const metadata: Metadata = { title: "Lessons" }

export default function TrainerLessonsPage() {
  return (
    <>
      <PageHeader
        title="Lessons"
        description="Lessons and materials for the courses you teach."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <CourseContent />
      </Suspense>
    </>
  )
}
