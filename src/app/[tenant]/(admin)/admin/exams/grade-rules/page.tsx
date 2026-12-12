import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { GradeRulesEditor } from "@/components/exams/grade-rules-editor"
import { getContext } from "@/server/context/context"
import { gradeRulesView } from "@/server/modules/exams/grades"

export const metadata: Metadata = { title: "Grade rules" }

async function GradeRulesPageContent() {
  return (
    <>
      <PageHeader
        title="Grade rules"
        description="Score bands for unit results, transcripts and certificates (Pearson BTEC / HN style)."
      />
      <GradeRulesEditor {...await gradeRulesView(await getContext())} />
    </>
  )
}

export default function GradeRulesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <GradeRulesPageContent />
    </Suspense>
  )
}
