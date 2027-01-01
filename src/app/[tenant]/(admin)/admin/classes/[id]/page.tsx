import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SessionDetail } from "@/components/schedule/session-detail"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { getSession } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Class" }

async function ClassContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  const [session, canTake, canEdit] = await Promise.all([
    getSession(ctx, id),
    canDo(ctx, "attendance", "full"),
    canDo(ctx, "timetable", "full"),
  ])
  if (!session) notFound()
  return (
    <SessionDetail
      session={session}
      portal="admin"
      canTake={canTake}
      canSchedule={canEdit}
      canEditRecord={canEdit}
    />
  )
}

// The class is read from the URL, so it streams in behind a skeleton.
export default function ClassPage({
  params,
}: PageProps<"/[tenant]/admin/classes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ClassContent params={params} />
    </Suspense>
  )
}
