import type { Metadata } from "next"
import { Suspense } from "react"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizBuilderBody } from "@/components/lms/quiz-pages"

export const metadata: Metadata = { title: "Edit quiz" }

export default function TrainerEditQuizPage({
  params,
}: PageProps<"/[tenant]/trainer/quizzes/[id]/edit">) {
  return (
    <>
      <BackButton href="/trainer/quizzes" label="Quizzes" />
      <PageHeader className="mt-2" title="Edit quiz" />
      <Suspense fallback={<DetailSkeleton />}>
        <QuizBuilderBody portal="trainer" params={params} />
      </Suspense>
    </>
  )
}
