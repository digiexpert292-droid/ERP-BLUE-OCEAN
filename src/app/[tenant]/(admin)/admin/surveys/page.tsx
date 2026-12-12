import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { SurveyBuilder } from "@/components/lms/survey-builder"
import { SurveyResults } from "@/components/lms/survey-results"
import { Suspense } from "react"
import { ClipboardList } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { getContext } from "@/server/context/context"
import {
  listSurveys,
  surveyAudiences,
} from "@/server/modules/engagement/surveys"
import { formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Surveys" }

async function Builder() {
  return <SurveyBuilder audiences={await surveyAudiences(await getContext())} />
}

async function Surveys() {
  const surveys = await listSurveys(await getContext())
  if (!surveys.length)
    return (
      <EmptyState
        icon={ClipboardList}
        title="No surveys yet"
        description="Send a survey to all students, a course or a batch."
      />
    )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {surveys.map((s) => (
        <Card key={s.id}>
          <CardContent className="grid gap-4">
            <SectionTitle
              title={s.title}
              description={`${s.audience} · ${s.responses.length} response(s) · closes ${formatDate(s.closes)}`}
              action={
                <span className="flex gap-1.5">
                  {s.anonymous && (
                    <StatusBadge status="Anonymous" tone="info" />
                  )}
                  <StatusBadge
                    status={s.status}
                    tone={s.status === "Open" ? "success" : "neutral"}
                  />
                </span>
              }
            />
            <SurveyResults
              questions={s.questions}
              anonymous={s.anonymous}
              // Names never leave the server for anonymous surveys.
              responses={s.responses}
            />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default function SurveysPage() {
  return (
    <>
      <PageHeader
        title="Surveys"
        description="Send surveys to students and see results as they come in."
        actions={
          <Suspense>
            <Builder />
          </Suspense>
        }
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Surveys />
      </Suspense>
    </>
  )
}
