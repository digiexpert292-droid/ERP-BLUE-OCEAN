import type { Metadata } from "next"
import { Suspense } from "react"
import { ClipboardList } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { SurveyForm } from "@/components/lms/survey-form"
import { formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { mySurveys } from "@/server/modules/engagement/surveys"

export const metadata: Metadata = { title: "Surveys" }

async function Open() {
  const open = await mySurveys(await getContext())
  if (!open.length)
    return <EmptyState icon={ClipboardList} title="No open surveys" />
  return (
    <div className="grid max-w-2xl gap-4">
      {open.map((s) => (
        <SurveyForm
          key={s.id}
          surveyId={s.id}
          title={s.title}
          anonymous={s.anonymous}
          closesLabel={formatDate(s.closes)}
          questions={s.questions}
        />
      ))}
    </div>
  )
}

export default function StudentSurveysPage() {
  return (
    <>
      <PageHeader
        title="Surveys"
        description="Tell us what is working and what is not. It takes two minutes."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Open />
      </Suspense>
    </>
  )
}
