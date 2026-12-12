import type { Metadata } from "next"
import { Suspense } from "react"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizBuilderBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "New quiz" }

export default function NewQuizPage() {
  return (
    <>
      <BackButton href="/admin/quizzes" label="Quizzes" />
      <PageHeader
        className="mt-2"
        title="New quiz"
        description="Pick questions from the bank, set the time limit and the open window."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizBuilderBody portal="admin" />
      </Suspense>
    </>
  )
}
