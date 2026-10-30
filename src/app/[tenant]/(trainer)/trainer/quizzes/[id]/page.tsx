import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { QuizDetail } from "@/components/lms/quiz-detail"
import { quizById, quizzes } from "@/lib/mock/lms"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"

const mine = () => batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)

export function generateStaticParams() {
  return quizzes
    .filter((q) => mine().includes(q.batchId))
    .map((q) => ({ id: q.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/trainer/quizzes/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: quizById(id)?.title ?? "Quiz" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const q = quizById(id)
  if (!q || !mine().includes(q.batchId)) notFound()
  return <QuizDetail quiz={q} portal="trainer" />
}

export default function TrainerQuizPage({
  params,
}: PageProps<"/[tenant]/trainer/quizzes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
