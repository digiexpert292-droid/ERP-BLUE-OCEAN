import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { QuizView } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "Quiz" }

export default function TrainerQuizPage({
  params,
}: PageProps<"/[tenant]/trainer/quizzes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <QuizView params={params} portal="trainer" />
    </Suspense>
  )
}
