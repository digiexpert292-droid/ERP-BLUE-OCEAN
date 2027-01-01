import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { LessonPlanner } from "@/components/lms/lesson-planner"
import { addDays, campusToday, formatDate, startOfWeek } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { plannerView } from "@/server/modules/engagement/syllabus"
import { trainerSwitchOn } from "@/server/modules/lms/scope"

export const metadata: Metadata = { title: "Lesson plans" }

const weekLabel = (start: string) =>
  `Week of ${formatDate(start, { day: "numeric", month: "short" })}`

async function Planner() {
  const ctx = await getContext()
  const [{ batches, syllabus, plans }, canEdit] = await Promise.all([
    plannerView(ctx),
    trainerSwitchOn(ctx, "lessons.manage"),
  ])
  const thisWeek = startOfWeek(campusToday())
  const weeks = [-14, -7, 0, 7].map((d) => {
    const start = addDays(thisWeek, d)
    return { start, label: weekLabel(start) }
  })
  return (
    <LessonPlanner
      batches={batches.map((b) => ({
        id: b.id,
        code: b.code,
        courseId: b.courseId,
      }))}
      syllabus={syllabus}
      weeks={weeks}
      canEdit={canEdit}
      plans={plans.map((p) => ({ ...p, weekLabel: weekLabel(p.weekStart) }))}
    />
  )
}

export default function LessonPlansPage() {
  return (
    <>
      <PageHeader
        title="Lesson plans"
        description="Plan each week from the syllabus and mark topics as taught."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Planner />
      </Suspense>
    </>
  )
}
