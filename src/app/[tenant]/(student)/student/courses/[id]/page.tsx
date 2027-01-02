import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { BookOpen } from "lucide-react"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { CourseViewer } from "@/components/lms/course-viewer"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { courseForStudent } from "@/server/modules/lms/learning"

export const metadata: Metadata = { title: "Course" }

async function CourseContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  // Students only open courses they are enrolled on.
  const data = await courseForStudent(ctx, id)
  if (!data) notFound()
  const today = campusToday()
  return (
    <>
      <BackButton href="/student/courses" label="Courses" />
      <PageHeader className="mt-2" title={data.course.name} />
      {data.lessons.length ? (
        <CourseViewer
          modules={data.course.units}
          lessons={data.lessons}
          done={data.done}
          seconds={data.seconds}
          quizzes={data.quizzes}
          today={today}
          notes={data.notes}
          questions={data.questions}
          downloads={data.materials}
        />
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No lessons yet"
          description="Your trainer has not published any lessons on this course yet."
        />
      )}
    </>
  )
}

export default function StudentCoursePage({
  params,
}: PageProps<"/[tenant]/student/courses/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CourseContent params={params} />
    </Suspense>
  )
}
