import { ListChecks } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { QuestionBank } from "@/components/lms/question-bank"
import { getContext } from "@/server/context/context"
import { listQuestions, questionCourses } from "@/server/modules/lms/questions"

/** The question bank of the courses the viewer manages. */
export async function QuestionBankContent() {
  const ctx = await getContext()
  const [courses, questions] = await Promise.all([
    questionCourses(ctx),
    listQuestions(ctx),
  ])
  if (!courses.length)
    return (
      <EmptyState
        icon={ListChecks}
        title="No courses yet"
        description={
          ctx.viewer?.role === "trainer"
            ? "Questions appear here for the courses of the batches you teach."
            : "Add a course under Academics first; its units sort the questions."
        }
      />
    )
  return <QuestionBank courses={courses} questions={questions} />
}
