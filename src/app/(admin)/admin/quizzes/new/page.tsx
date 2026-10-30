import type { Metadata } from "next"
import { BackButton } from "@/components/shared/profile-header"
import { PageHeader } from "@/components/shared/page-header"
import { QuizBuilder } from "@/components/lms/quiz-builder"
import { batchesWithContent, questions } from "@/lib/mock/lms"
import { batchOptions } from "@/lib/mock/lms-views"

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
      <QuizBuilder
        batches={batchOptions(batchesWithContent.map((b) => b.id))}
        questions={questions}
        mode="admin"
        backHref="/admin/quizzes"
      />
    </>
  )
}
