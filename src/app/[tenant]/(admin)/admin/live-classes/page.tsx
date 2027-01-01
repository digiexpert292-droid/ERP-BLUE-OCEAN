import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { LiveClassesBoard } from "@/components/lms/live-classes-board"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { upcomingOnline } from "@/server/modules/schedule/sessions"

export const metadata: Metadata = { title: "Live classes" }

async function LiveClassesPageContent() {
  const ctx = await getContext()
  // Who runs the timetable adds links here; others see the classes with one.
  const canEditLinks = await canDo(ctx, "timetable", "full")
  const sessions = await upcomingOnline(ctx, { withoutLink: canEditLinks })
  return (
    <>
      <PageHeader
        title="Live classes"
        description="Online and blended classes on Zoom, Google Meet or Teams."
      />
      <LiveClassesBoard
        sessions={sessions}
        canEditLinks={canEditLinks}
        hrefBase="/admin/classes"
      />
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
