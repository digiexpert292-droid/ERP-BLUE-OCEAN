import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { UserAccessManager } from "@/components/access/user-access-manager"
import { getContext } from "@/server/context/context"
import { canManageAccess } from "@/server/guards/guards"
import { listMembers } from "@/server/modules/access/members"
import { rolesView } from "@/server/modules/access/roles"

export const metadata: Metadata = { title: "User access" }

async function Members() {
  const ctx = await getContext()
  const [members, view, canEdit] = await Promise.all([
    listMembers(ctx),
    rolesView(ctx),
    canManageAccess(ctx),
  ])
  return (
    <UserAccessManager members={members} roles={view.roles} canEdit={canEdit} />
  )
}

export default function UserAccessPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Members />
    </Suspense>
  )
}
