import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SessionDetail } from "@/components/schedule/session-detail"
import { getContext } from "@/server/context/context"
import { getSession } from "@/server/modules/schedule/sessions"
import { getOwnTrainer } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "Class" }

async function ClassContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await getContext()
  // getSession returns null for a class outside the trainer's own batches.
  const [session, me] = await Promise.all([
    getSession(ctx, id),
    getOwnTrainer(ctx),
  ])
  if (!session || !me) notFound()
  return (
    <SessionDetail
      session={session}
      portal="trainer"
      canTake={me.switches["attendance.take"]}
      canEditLate={me.switches["attendance.edit_late"]}
      // Someone covering a class teaches it; moving it stays with its trainer.
      canSchedule={me.switches["classes.schedule"] && !session.coverFor}
      canEditRecord={me.switches["lessons.manage"]}
    />
  )
}

export default function TrainerClassPage({
  params,
}: PageProps<"/[tenant]/trainer/classes/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ClassContent params={params} />
    </Suspense>
  )
}
