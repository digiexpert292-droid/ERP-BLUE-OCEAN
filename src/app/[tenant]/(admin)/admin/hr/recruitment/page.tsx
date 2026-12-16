import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { RecruitmentBoard } from "@/components/hr/recruitment-board"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { recruitment } from "@/server/modules/hr/recruitment"

export const metadata: Metadata = { title: "Recruitment" }

async function Board() {
  const ctx = await getContext()
  const [view, canEdit] = await Promise.all([
    recruitment(ctx),
    canDo(ctx, "staff", "full"),
  ])
  return <RecruitmentBoard view={view} canEdit={canEdit} />
}

export default function RecruitmentPage() {
  return (
    <>
      <PageHeader
        title="Recruitment"
        description="Job posts and applicants, from Applied to Hired. Add a hired person under Staff or Trainers."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Board />
      </Suspense>
    </>
  )
}
