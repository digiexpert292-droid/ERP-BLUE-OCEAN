import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { LiveClassesBoard } from "@/components/lms/live-classes-board"
import { getContext } from "@/server/context/context"
import { trainerSwitchOn } from "@/server/modules/lms/scope"
import { upcomingOnline } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Live classes" }

async function TrainerLiveClassesPageContent() {
  // Only the viewer's own batches for a trainer (server scope).
  const ctx = await getContext()
  const canEditLinks = await trainerSwitchOn(ctx, "lessons.manage")
  const sessions = await upcomingOnline(ctx, { withoutLink: canEditLinks })
  return (
    <>
      <PageHeader
        title="Live classes"
        description="Add a Google Meet, Zoom or other link to your classes and start them."
      />
      <LiveClassesBoard
        sessions={sessions}
        canEditLinks={canEditLinks}
        hrefBase="/trainer/classes"
      />
    </>
  )
}

export default function TrainerLiveClassesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TrainerLiveClassesPageContent />
    </Suspense>
  )
}
