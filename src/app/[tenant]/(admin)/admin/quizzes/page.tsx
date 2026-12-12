import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizzesBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "Quizzes & question bank" }

export default function QuizzesPage({
  searchParams,
}: PageProps<"/[tenant]/admin/quizzes">) {
  const tab = searchParams.then((q) =>
    typeof q.tab === "string" ? q.tab : undefined,
  )
  return (
    <>
      <PageHeader
        title="Quizzes & question bank"
        description="Timed quizzes built from the question bank. Trainer quizzes wait here for approval."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizzesBody portal="admin" tab={tab} />
      </Suspense>
    </>
  )
}
