import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { GradeRulesEditor } from "@/components/exams/grade-rules-editor"
import { gradeRules } from "@/lib/mock/exams"

export const metadata: Metadata = { title: "Grade rules" }

export default function GradeRulesPage() {
  return (
    <>
      <PageHeader
        title="Grade rules"
        description="Score bands for unit results, transcripts and certificates (Pearson BTEC / HN style)."
      />
      <GradeRulesEditor initial={gradeRules} />
    </>
  )
}
