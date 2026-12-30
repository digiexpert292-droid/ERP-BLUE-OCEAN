import type { Metadata } from "next"
import { Suspense } from "react"
import { LiveClassesBoard } from "@/components/lms/live-classes-board"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { getContext } from "@/server/context/context"
import { upcomingOnline } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Live classes" }

async function Classes() {
  // Only the student's own batches (server scope).
  return (
    <LiveClassesBoard
      sessions={await upcomingOnline(await getContext())}
      student
    />
  )
}

export default function StudentLiveClassesPage() {
  return (
    <>
      <PageHeader
        title="Live classes"
        description="Join your online classes here."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Classes />
      </Suspense>
    </>
  )
}
