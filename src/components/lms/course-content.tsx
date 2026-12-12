import { BookOpen } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { ContentBuilder } from "@/components/lms/content-builder"
import { getContext } from "@/server/context/context"
import { contentCourses, contentFor } from "@/server/modules/lms/content"
import { lessonQuestionsFor } from "@/server/modules/lms/learning"
import { canEditContent } from "@/server/modules/lms/scope"

/** Lessons and resource library of the courses the viewer manages. */
export async function CourseContent() {
  const ctx = await getContext()
  const courses = await contentCourses(ctx)
  if (!courses.length)
    return (
      <EmptyState
        icon={BookOpen}
        title="No courses yet"
        description={
          ctx.viewer?.role === "trainer"
            ? "Lessons appear here for the courses of the batches you teach."
            : "Add a course under Academics first; its units become the modules here."
        }
      />
    )
  const [{ lessons, materials }, questions, canEdit] = await Promise.all([
    contentFor(ctx, courses),
    lessonQuestionsFor(ctx),
    canEditContent(ctx),
  ])
  return (
    <ContentBuilder
      courses={courses}
      lessons={lessons}
      materials={materials}
      questions={questions}
      canEdit={canEdit}
    />
  )
}
