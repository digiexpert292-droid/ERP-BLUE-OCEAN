import type { Metadata } from "next"
import Link from "next/link"
import { PageHeader } from "@/components/shared/page-header"
import { GradeRulesEditor } from "@/components/exams/grade-rules-editor"
import { gradeRules } from "@/lib/mock/exams"

export const metadata: Metadata = { title: "Grading" }

export default function GradingSettingsPage() {
  return (
    <>
      <PageHeader
        title="Grading"
        description="Score bands for every programme. Unit results are 60% coursework and 40% exam unless an exam sets its own weight."
      />
      <GradeRulesEditor initial={gradeRules} />
      <p className="mt-4 text-sm text-muted-foreground">
        Certificate rules (results, attendance, fees) are set per template in{" "}
        <Link
          href="/admin/certificates/templates"
          className="text-ocean-600 hover:underline dark:text-wave-400"
        >
          certificate templates
        </Link>
        .
      </p>
    </>
  )
}
