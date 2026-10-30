import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { CourseViewer } from "@/components/lms/course-viewer"
import { batchById, courseById, courses } from "@/lib/mock/academics"
import { lessonsForCourse } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"

const myCourseId = () =>
  batchById(studentById(CURRENT_STUDENT_ID)!.batchId).courseId

export function generateStaticParams() {
  return [{ id: myCourseId() }]
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/student/courses/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: courses.find((c) => c.id === id)?.name ?? "Course" }
}

async function CourseContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Students only open the course they are enrolled in.
  if (id !== myCourseId()) notFound()
  const course = courseById(id)
  const lessons = lessonsForCourse(id).filter((l) => l.published)
  return (
    <>
      <BackButton href="/student/courses" label="Courses" />
      <PageHeader className="mt-2" title={course.name} />
      <CourseViewer
        modules={course.units}
        lessons={lessons}
        initiallyDone={lessons
          .filter((l) => course.units.indexOf(l.module) < 2)
          .map((l) => l.id)}
      />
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
