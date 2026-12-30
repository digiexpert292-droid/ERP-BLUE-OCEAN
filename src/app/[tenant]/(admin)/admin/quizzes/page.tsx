import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizzesBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "Quizzes & question bank" }

export default function QuizzesPage() {
  return (
    <>
      <PageHeader
        title="Quizzes & question bank"
        description="Timed quizzes built from the question bank. Trainer quizzes wait here for approval."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizzesBody portal="admin" />
      </Suspense>
    </>
  )
}
