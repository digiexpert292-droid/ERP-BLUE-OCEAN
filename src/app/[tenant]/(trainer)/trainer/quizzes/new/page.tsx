import type { Metadata } from "next"
import { BackButton } from "@/components/shared/profile-header"
import { PageHeader } from "@/components/shared/page-header"
import { QuizBuilder } from "@/components/lms/quiz-builder"
import { questions } from "@/lib/mock/lms"
import { batchOptions } from "@/lib/mock/lms-views"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"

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
      <QuizBuilder
        batches={batchOptions(
          batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id),
        )}
        questions={questions}
        mode="trainer"
        backHref="/trainer/quizzes"
      />
    </>
  )
}
