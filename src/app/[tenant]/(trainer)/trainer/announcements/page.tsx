import type { Metadata } from "next"
import { Lock } from "lucide-react"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { AnnouncementsManager } from "@/components/communication/announcements-manager"
import { announcements, readReceipts } from "@/lib/mock/communication"
import {
  CURRENT_TRAINER_ID,
  batchesForTrainer,
  trainerById,
} from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

export const metadata: Metadata = { title: "Announcements" }

export default function TrainerAnnouncementsPage() {
  const me = trainerById(CURRENT_TRAINER_ID)!
  const myBatches = batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.code)
  const canPost =
    users.find((u) => u.id === me.userId)?.switches?.["announcements.post"] ??
    true
  const mine = announcements.filter(
    (a) =>
      a.author === me.name ||
      (a.audience.kind === "Batch" && myBatches.includes(a.audience.value)) ||
      (a.audience.kind === "Role" && a.audience.value === "Trainers") ||
      a.audience.kind === "Everyone",
  )

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Post to your batches and read campus-wide notices."
      />
      {canPost ? (
        <AnnouncementsManager
          initial={mine}
          receipts={Object.fromEntries(
            mine.map((a) => [a.id, readReceipts(a)]),
          )}
          audiences={{ roles: [], courses: [], batches: myBatches }}
          author={me.name}
          batchOnly
        />
      ) : (
        <EmptyState
          icon={Lock}
          title="Posting is switched off"
          description="Ask the coordinator to turn on “Post announcements to their batches”."
        />
      )}
    </>
  )
}
