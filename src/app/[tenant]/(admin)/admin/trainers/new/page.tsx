import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { TrainerWizard } from "@/components/people/trainer-wizard"
import { getContext } from "@/server/context/context"
import { canManageAccess } from "@/server/guards/guards"
import { assignableBatches } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "Add trainer" }

async function Wizard() {
  const ctx = await getContext()
  const [batches, canSetAccess] = await Promise.all([
    assignableBatches(ctx),
    canManageAccess(ctx),
  ])
  return <TrainerWizard batches={batches} canSetAccess={canSetAccess} />
}

export default function NewTrainerPage() {
  return (
    <>
      <BackButton href="/admin/trainers" label="Trainers" />
      <PageHeader
        className="mt-2"
        title="Add trainer"
        description="Enter details, choose permissions, assign batches, then send the login invite."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Wizard />
      </Suspense>
    </>
  )
}
