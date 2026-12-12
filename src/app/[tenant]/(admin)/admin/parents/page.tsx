import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ParentsManager } from "@/components/people/parents-manager"
import { getContext } from "@/server/context/context"
import {
  linkChoices,
  listGuardians,
} from "@/server/modules/guardians/guardians"

export const metadata: Metadata = { title: "Parents" }

async function Parents() {
  const ctx = await getContext()
  const [guardians, { students }] = await Promise.all([
    listGuardians(ctx),
    linkChoices(ctx),
  ])
  return <ParentsManager guardians={guardians} students={students} />
}

export default function ParentsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Parents />
    </Suspense>
  )
}
