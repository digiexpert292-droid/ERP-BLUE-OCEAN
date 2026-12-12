import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarClock, Globe2, Hourglass, Trophy } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExternalExams } from "@/components/exams/external-exams"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { externalView } from "@/server/modules/exams/external"

export const metadata: Metadata = { title: "External exams" }

async function Content() {
  const ctx = await getContext()
  const today = campusToday()
  const view = await externalView(ctx)
  const all = view.rows
  const active = all.filter((e) => e.status !== "Cancelled")
  const results = all.filter((e) => e.status === "Result received")
  const passed = results.filter((e) => !/not passed/i.test(e.result ?? ""))
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Candidates"
          value={String(active.length)}
          icon={Globe2}
          tone="ocean"
        />
        <StatCard
          label="Tests in 30 days"
          value={String(
            active.filter(
              (e) =>
                e.testDate &&
                e.testDate >= today &&
                e.testDate <= addDays(today, 30),
            ).length,
          )}
          icon={CalendarClock}
        />
        <StatCard
          label="Waiting for results"
          value={String(all.filter((e) => e.status === "Sat").length)}
          icon={Hourglass}
          tone="warning"
        />
        <StatCard
          label="Pass rate"
          value={
            results.length
              ? `${Math.round((passed.length / results.length) * 100)}%`
              : "—"
          }
          icon={Trophy}
          tone="success"
          hint={`${results.length} results in`}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ExternalExams {...view} />
        </CardContent>
      </Card>
    </>
  )
}

export default function ExternalExamsPage() {
  return (
    <>
      <PageHeader
        title="External exams"
        description="IELTS, Cambridge, Goethe and PMI candidates: registration, booking, test day and results."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
