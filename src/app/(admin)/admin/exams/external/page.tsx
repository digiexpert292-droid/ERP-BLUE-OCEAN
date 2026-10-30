import type { Metadata } from "next"
import { CalendarClock, Globe2, Hourglass, Trophy } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ExternalExams } from "@/components/exams/external-exams"
import { externalExams } from "@/lib/mock/exams"
import { students } from "@/lib/mock/people"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "External exams" }

export default function ExternalExamsPage() {
  const active = externalExams.filter((e) => e.status !== "Cancelled")
  const results = externalExams.filter((e) => e.status === "Result received")
  const passed = results.filter((e) => !/not passed/i.test(e.result ?? ""))
  return (
    <>
      <PageHeader
        title="External exams"
        description="IELTS, Cambridge, Goethe and PMI candidates: registration, booking, test day and results."
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Candidates"
          value={String(active.length)}
          icon={Globe2}
          tone="ocean"
          hint="this year"
        />
        <StatCard
          label="Tests in 30 days"
          value={String(
            active.filter(
              (e) =>
                e.testDate &&
                e.testDate >= TODAY &&
                e.testDate <= addDays(TODAY, 30),
            ).length,
          )}
          icon={CalendarClock}
        />
        <StatCard
          label="Waiting for results"
          value={String(externalExams.filter((e) => e.status === "Sat").length)}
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
          <ExternalExams
            initial={externalExams}
            students={students
              .filter((s) => s.status !== "Withdrawn")
              .map((s) => ({ id: s.id, name: s.name }))}
          />
        </CardContent>
      </Card>
    </>
  )
}
