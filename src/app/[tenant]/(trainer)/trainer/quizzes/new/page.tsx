import type { Metadata } from "next"
import { Suspense } from "react"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizBuilderBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "New quiz" }

export default function TrainerNewQuizPage() {
  return (
    <>
      <BackButton href="/trainer/quizzes" label="Quizzes" />
      <PageHeader
        className="mt-2"
        title="New quiz"
        description="When it is ready, send it to the coordinator for approval."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizBuilderBody portal="trainer" />
      </Suspense>
    </>
  )
}
