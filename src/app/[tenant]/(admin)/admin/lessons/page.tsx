import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { CourseContent } from "@/components/lms/course-content"

export const metadata: Metadata = { title: "Lessons" }

export default function LessonsPage() {
  return (
    <>
      <PageHeader
        title="Lessons"
        description="Course content in modules and lessons — video, audio, reading, files, links, live classes, quizzes and assignments — with release rules and a shared resource library."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <CourseContent />
      </Suspense>
    </>
  )
}
