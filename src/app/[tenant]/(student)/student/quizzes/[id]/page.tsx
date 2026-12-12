import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizAttempt } from "@/components/lms/quiz-attempt"
import { getContext } from "@/server/context/context"
import { myQuiz } from "@/server/modules/lms/attempts"

export const metadata: Metadata = { title: "Quiz" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Only published quizzes of the student's own batches open.
  const quiz = await myQuiz(await getContext(), id)
  if (!quiz) notFound()
  return (
    <>
      <BackButton href="/student/quizzes" label="Quizzes" />
      <PageHeader className="mt-2" title={quiz.title} />
      <QuizAttempt key={quiz.current?.id ?? "overview"} quiz={quiz} />
    </>
  )
}

export default function StudentQuizPage({
  params,
}: PageProps<"/[tenant]/student/quizzes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
