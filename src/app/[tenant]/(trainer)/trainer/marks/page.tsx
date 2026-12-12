import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { MarksEntry } from "@/components/lms/marks-entry"
import { getContext } from "@/server/context/context"
import { markSheets } from "@/server/modules/lms/marks"
import { mayDo } from "@/server/modules/lms/scope"

export const metadata: Metadata = { title: "Marks" }

async function Sheets() {
  const ctx = await getContext()
  const [sets, mayEnter] = await Promise.all([
    markSheets(ctx),
    mayDo(ctx, "marks.edit"),
  ])
  return <MarksEntry sets={sets} switchedOff={!mayEnter} />
}

export default function TrainerMarksPage() {
  return (
    <>
      <PageHeader
        title="Marks"
        description="Enter unit marks and feedback, then send them to the coordinator. Grades follow the Pearson bands."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Sheets />
      </Suspense>
    </>
  )
}
