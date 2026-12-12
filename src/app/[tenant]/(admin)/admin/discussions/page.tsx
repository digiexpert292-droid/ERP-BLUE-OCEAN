import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { DiscussionBoard } from "@/components/lms/discussion-board"
import { getContext } from "@/server/context/context"
import { discussionBoard } from "@/server/modules/engagement/discussions"

export const metadata: Metadata = { title: "Discussions" }

async function Board() {
  return <DiscussionBoard {...await discussionBoard(await getContext())} />
}

export default function AdminDiscussionsPage() {
  return (
    <>
      <PageHeader
        title="Discussions"
        description="Course forums across the institute. Hide off-topic posts and mark the best answers."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Board />
      </Suspense>
    </>
  )
}
