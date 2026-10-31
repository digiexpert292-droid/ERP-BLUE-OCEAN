import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { QuizDetail } from "@/components/lms/quiz-detail"
import { quizById, quizzes } from "@/lib/mock/lms"

export function generateStaticParams() {
  return quizzes.map((q) => ({ id: q.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/quizzes/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: quizById(id)?.title ?? "Quiz" }
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const q = quizById(id)
  if (!q) notFound()
  return <QuizDetail quiz={q} portal="admin" />
}

export default function QuizPage({
  params,
}: PageProps<"/[tenant]/admin/quizzes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
