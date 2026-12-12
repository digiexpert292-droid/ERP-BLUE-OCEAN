import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { FeePlansManager } from "@/components/finance/fee-plans-manager"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { feePlanCourses, listFeePlans } from "@/server/modules/fees/plans"

export const metadata: Metadata = { title: "Fee plans" }

async function Plans() {
  const ctx = await getContext()
  const [plans, courses, canEdit] = await Promise.all([
    listFeePlans(ctx),
    feePlanCourses(ctx),
    canDo(ctx, "fees", "full"),
  ])
  return (
    <FeePlansManager
      plans={plans}
      courses={courses}
      canEdit={canEdit}
      today={campusToday()}
    />
  )
}

export default function FeePlansPage() {
  return (
    <>
      <PageHeader
        title="Fee plans"
        description="Course fees in PKR with instalment schedules and late-fee rules."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Plans />
      </Suspense>
    </>
  )
}
