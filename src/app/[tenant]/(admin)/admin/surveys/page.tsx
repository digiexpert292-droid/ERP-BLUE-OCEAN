import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { SurveyActions } from "@/components/lms/survey-actions"
import { SurveyBuilder } from "@/components/lms/survey-builder"
import { SurveyResults } from "@/components/lms/survey-results"
import { Suspense } from "react"
import { ClipboardList } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { DeleteButton } from "@/components/shared/delete-button"
import { deleteSurvey } from "@/server/modules/engagement/actions"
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
  const ctx = await getContext()
  const [surveys, audiences, canDelete] = await Promise.all([
    listSurveys(ctx),
    surveyAudiences(ctx),
    canAdminDelete(ctx, "lessons"),
  ])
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
              description={`${s.audience} · ${s.responses.length} response(s) · ${s.status === "Open" ? `closes ${formatDate(s.closes)}` : "closed"}`}
              action={
                <span className="flex items-center gap-1.5">
                  {s.anonymous && (
                    <StatusBadge status="Anonymous" tone="info" />
                  )}
                  <StatusBadge
                    status={s.status}
                    tone={s.status === "Open" ? "success" : "neutral"}
                  />
                  <SurveyActions
                    survey={{
                      id: s.id,
                      title: s.title,
                      audience: { value: s.audienceValue, label: s.audience },
                      anonymous: s.anonymous,
                      closes: s.closes,
                      questions: s.questions,
                      answered: s.responses.length > 0,
                    }}
                    open={s.status === "Open"}
                    audiences={audiences}
                  />
                  {canDelete && (
                    <DeleteButton
                      what="survey"
                      name={s.title}
                      size="icon"
                      remove={deleteSurvey.bind(null, { id: s.id })}
                    />
                  )}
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
