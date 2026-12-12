import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SessionDetail } from "@/components/schedule/session-detail"
import { getContext } from "@/server/context/context"
import { getSession } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Class" }

async function ClassContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getSession(await getContext(), id)
  if (!session) notFound()
  return <SessionDetail session={session} portal="admin" />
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
