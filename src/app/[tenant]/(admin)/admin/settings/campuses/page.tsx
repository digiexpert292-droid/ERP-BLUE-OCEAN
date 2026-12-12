import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { CampusesManager } from "@/components/settings/campuses-manager"
import { getContext } from "@/server/context/context"
import { listCampuses } from "@/server/modules/settings/campuses"

export const metadata: Metadata = { title: "Campuses" }

async function Campuses() {
  const ctx = await getContext()
  const canEdit = ctx.viewer?.role === "super_admin"
  return <CampusesManager initial={await listCampuses(ctx)} canEdit={canEdit} />
}

export default function CampusesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Campuses />
    </Suspense>
  )
}
