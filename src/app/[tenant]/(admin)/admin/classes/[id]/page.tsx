import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SessionDetail } from "@/components/schedule/session-detail"
import { batchById } from "@/lib/mock/academics"
import { sessionById, sessions } from "@/lib/mock/sessions"

export function generateStaticParams() {
  return sessions.map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/classes/[id]">): Promise<Metadata> {
  const { id } = await params
  const s = sessionById(id)
  return { title: s ? `${batchById(s.batchId).code} · ${s.date}` : "Class" }
}

async function ClassContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = sessionById(id)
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
