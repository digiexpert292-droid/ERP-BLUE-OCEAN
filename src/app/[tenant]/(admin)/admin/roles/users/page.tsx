import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { UserAccessManager } from "@/components/access/user-access-manager"
import { getContext } from "@/server/context/context"
import { listMembers } from "@/server/modules/access/members"

export const metadata: Metadata = { title: "User access" }

async function Members() {
  return <UserAccessManager members={await listMembers(await getContext())} />
}

export default function UserAccessPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Members />
    </Suspense>
  )
}
