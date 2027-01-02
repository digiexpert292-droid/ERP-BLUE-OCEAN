import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ExamView } from "@/components/exams/exam-view"
import { getContext } from "@/server/context/context"
import { examDetail } from "@/server/modules/exams/exams"
import { gradeRulesFor } from "@/server/modules/exams/grades"

export const metadata: Metadata = { title: "Exam" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const exam = await examDetail(ctx, id)
  if (!exam) notFound()
  return (
    <ExamView
      exam={exam}
      rules={await gradeRulesFor(ctx.db)}
      base="/trainer/exams"
    />
  )
}

export default function TrainerExamPage({
  params,
}: PageProps<"/[tenant]/trainer/exams/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
