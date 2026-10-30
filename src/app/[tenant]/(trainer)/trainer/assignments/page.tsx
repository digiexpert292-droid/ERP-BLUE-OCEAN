import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AssignmentsManager } from "@/components/lms/assignments-manager"
import { assignments } from "@/lib/mock/lms"
import { assignmentRows, batchUnits } from "@/lib/mock/lms-views"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

export const metadata: Metadata = { title: "Assignments" }

export default function TrainerAssignmentsPage() {
  const mine = batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)
  const canCreate =
    users.find((u) => u.id === "U-007")?.switches?.["assignments.create"] ??
    true
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Set work for your batches, collect submissions and mark them."
      />
      <AssignmentsManager
        rows={assignmentRows(
          assignments.filter((a) => mine.includes(a.batchId)),
        )}
        batches={batchUnits(mine)}
        hrefBase="/trainer/assignments"
        canCreate={canCreate}
      />
    </>
  )
}
