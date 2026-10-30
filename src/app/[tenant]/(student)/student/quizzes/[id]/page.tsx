import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { BackButton } from "@/components/shared/profile-header"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { QuizAttempt } from "@/components/lms/quiz-attempt"
import { quizById, quizQuestions, quizzes } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { TODAY } from "@/lib/time"

const myBatch = () => studentById(CURRENT_STUDENT_ID)!.batchId
const isOpen = (id: string) => {
  const q = quizById(id)
  return (
    !!q &&
    q.batchId === myBatch() &&
    q.status === "Published" &&
    q.opens <= TODAY &&
    q.closes >= TODAY
  )
}

export function generateStaticParams() {
  return quizzes.filter((q) => isOpen(q.id)).map((q) => ({ id: q.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/student/quizzes/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: quizById(id)?.title ?? "Quiz" }
}

/** Same order for a student every time, so shuffling is stable across reloads. */
function shuffled<T extends { id: string }>(list: T[], seed: string) {
  const score = (x: T) =>
    [...(seed + x.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  return [...list].sort((a, b) => score(a) - score(b))
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isOpen(id)) notFound()
  const q = quizById(id)!
  const list = q.shuffle
    ? shuffled(quizQuestions(q), CURRENT_STUDENT_ID)
    : quizQuestions(q)
  return (
    <>
      <BackButton href="/student/quizzes" label="Quizzes" />
      <PageHeader className="mt-2" title={q.title} />
      <QuizAttempt
        quizId={q.id}
        title={q.title}
        timeLimit={q.timeLimit}
        showResultsNow={q.showResults === "Immediately"}
        questions={list}
        backHref="/student/quizzes"
      />
    </>
  )
}

export default function StudentQuizPage({
  params,
}: PageProps<"/[tenant]/student/quizzes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
