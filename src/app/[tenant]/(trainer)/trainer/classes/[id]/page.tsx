import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { SessionDetail } from "@/components/schedule/session-detail"
import { batchById } from "@/lib/mock/academics"
import { CURRENT_TRAINER_ID } from "@/lib/mock/people"
import { sessionById, sessionsForTrainer } from "@/lib/mock/sessions"
import { users } from "@/lib/mock/users"

export function generateStaticParams() {
  return sessionsForTrainer(CURRENT_TRAINER_ID).map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/trainer/classes/[id]">): Promise<Metadata> {
  const { id } = await params
  const s = sessionById(id)
  return { title: s ? `${batchById(s.batchId).code} · ${s.date}` : "Class" }
}

async function ClassContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = sessionById(id)
  // Trainers only reach classes of their own batches.
  if (
    !session ||
    !batchById(session.batchId).trainerIds.includes(CURRENT_TRAINER_ID)
  )
    notFound()
  const switches = users.find((u) => u.id === "U-007")?.switches ?? {}
  return (
    <SessionDetail
      session={session}
      portal="trainer"
      canEditLate={switches["attendance.edit_late"] ?? false}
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
