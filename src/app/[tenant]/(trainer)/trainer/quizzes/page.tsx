import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizzesBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "Quizzes & question bank" }

export default function TrainerQuizzesPage() {
  return (
    <>
      <PageHeader
        title="Quizzes & question bank"
        description="Build quizzes from your courses' question bank. The coordinator approves them before students see them."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizzesBody portal="trainer" />
      </Suspense>
    </>
  )
}
