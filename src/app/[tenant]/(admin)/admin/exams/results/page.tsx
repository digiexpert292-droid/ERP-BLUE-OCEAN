import type { Metadata } from "next"
import { CheckCircle2, ClipboardCheck, Megaphone, PenLine } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ResultSheetsList } from "@/components/exams/results"
import { batchById } from "@/lib/mock/academics"
import { resultSheets, sheetRows } from "@/lib/mock/exams"

export const metadata: Metadata = { title: "Results" }

export default function ResultsPage() {
  const cards = [...resultSheets].reverse().map((s) => {
    const rows = sheetRows(s)
    return {
      id: s.id,
      batch: batchById(s.batchId).code,
      unit: s.unit,
      unitNo: s.unitNo,
      status: s.status,
      submittedBy: s.submittedBy,
      updated: s.updated,
      students: rows.length,
      passRate: rows.length
        ? Math.round((rows.filter((r) => r.passing).length / rows.length) * 100)
        : 0,
      average: rows.length
        ? Math.round(rows.reduce((n, r) => n + r.final, 0) / rows.length)
        : 0,
    }
  })
  const count = (status: string) =>
    resultSheets.filter((s) => s.status === status).length
  return (
    <>
      <PageHeader
        title="Results"
        description="Unit result sheets: trainer sends → coordinator approves → published to students."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waiting for approval"
          value={String(count("Pending approval"))}
          icon={ClipboardCheck}
          tone="warning"
        />
        <StatCard
          label="Approved, not published"
          value={String(count("Approved"))}
          icon={CheckCircle2}
          tone="ocean"
        />
        <StatCard
          label="Being marked"
          value={String(count("Draft") + count("Returned"))}
          icon={PenLine}
        />
        <StatCard
          label="Published"
          value={String(count("Published"))}
          icon={Megaphone}
          tone="success"
        />
      </div>
      <ResultSheetsList sheets={cards} />
    </>
  )
}
