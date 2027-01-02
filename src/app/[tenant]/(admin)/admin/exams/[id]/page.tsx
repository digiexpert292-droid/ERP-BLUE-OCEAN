import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ExamView } from "@/components/exams/exam-view"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import {
  examDetail,
  examOptions,
  listExams,
} from "@/server/modules/exams/exams"
import { gradeRulesFor } from "@/server/modules/exams/grades"

export const metadata: Metadata = { title: "Exam" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const exam = await examDetail(ctx, id)
  if (!exam) notFound()
  const [rules, rows, options] = await Promise.all([
    gradeRulesFor(ctx.db),
    exam.canEdit ? listExams(ctx) : [],
    exam.canEdit ? examOptions(ctx) : null,
  ])
  return (
    <ExamView
      exam={exam}
      rules={rules}
      base="/admin/exams"
      edit={options ? { rows, options, today: campusToday() } : undefined}
    />
  )
}

export default function ExamPage({
  params,
}: PageProps<"/[tenant]/admin/exams/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
