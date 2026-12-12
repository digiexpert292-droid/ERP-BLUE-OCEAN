import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { CheckCircle2, ClipboardCheck, Megaphone, PenLine } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ResultSheetsList } from "@/components/exams/results"
import { getContext } from "@/server/context/context"
import { resultSheetCards } from "@/server/modules/exams/results"

export const metadata: Metadata = { title: "Results" }

async function ResultsPageContent() {
  const cards = await resultSheetCards(await getContext())
  const count = (status: string) =>
    cards.filter((s) => s.status === status).length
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

export default function ResultsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ResultsPageContent />
    </Suspense>
  )
}
