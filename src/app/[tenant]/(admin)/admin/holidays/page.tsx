import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { HolidaysManager } from "@/components/schedule/holidays-manager"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listHolidays } from "@/server/modules/schedule/holidays"

export const metadata: Metadata = { title: "Holidays" }

async function Holidays() {
  const ctx = await getContext()
  const [holidays, canEdit] = await Promise.all([
    listHolidays(ctx),
    canDo(ctx, "timetable", "full"),
  ])
  return <HolidaysManager holidays={holidays} canEdit={canEdit} />
}

export default function HolidaysPage() {
  return (
    <>
      <PageHeader
        title="Holidays"
        description="Days the institute is closed. The timetable skips them."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Holidays />
      </Suspense>
    </>
  )
}
