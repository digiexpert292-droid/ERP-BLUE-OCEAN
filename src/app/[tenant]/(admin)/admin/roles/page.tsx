import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { RolesManager } from "@/components/access/roles-manager"
import { getContext } from "@/server/context/context"
import { canManageAccess } from "@/server/guards/guards"
import { rolesView } from "@/server/modules/access/roles"

export const metadata: Metadata = { title: "Roles & permissions" }

async function Roles() {
  const ctx = await getContext()
  const [view, canEdit] = await Promise.all([
    rolesView(ctx),
    canManageAccess(ctx),
  ])
  return <RolesManager initial={view} canEdit={canEdit} />
}

export default function RolesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Roles />
    </Suspense>
  )
}
