import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { LiveClassesBoard } from "@/components/lms/live-classes-board"
import { getContext } from "@/server/context/context"
import { upcomingOnline } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Live classes" }

async function LiveClassesPageContent() {
  // Only the viewer's own batches for a trainer (server scope).
  const sessions = await upcomingOnline(await getContext())
  return (
    <>
      <PageHeader
        title="Live classes"
        description="Online and blended classes on Zoom, Google Meet or Teams."
      />
      <LiveClassesBoard sessions={sessions} hrefBase="/admin/classes" />
    </>
  )
}

export default function LiveClassesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <LiveClassesPageContent />
    </Suspense>
  )
}
