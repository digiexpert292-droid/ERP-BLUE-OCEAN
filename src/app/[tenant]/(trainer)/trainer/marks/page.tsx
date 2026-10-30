import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { MarksEntry, type MarksSet } from "@/components/lms/marks-entry"
import { batchById } from "@/lib/mock/academics"
import { marksRows, unitMarks } from "@/lib/mock/lms"
import { CURRENT_TRAINER_ID, batchesForTrainer } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"

export const metadata: Metadata = { title: "Marks" }

export default function TrainerMarksPage() {
  const mine = batchesForTrainer(CURRENT_TRAINER_ID).map((b) => b.id)
  const canEdit =
    users.find((u) => u.id === "U-007")?.switches?.["marks.edit"] ?? true
  const sets: MarksSet[] = unitMarks
    .filter((m) => mine.includes(m.batchId))
    .map((m) => ({
      id: m.id,
      batch: batchById(m.batchId).code,
      unit: m.unit,
      status: m.status,
      updated: m.updated,
      rows: marksRows(m),
    }))

  return (
    <>
      <PageHeader
        title="Marks"
        description="Enter unit marks and feedback, then send them to the coordinator. Grades follow the Pearson bands."
      />
      <MarksEntry sets={sets} canEdit={canEdit} />
    </>
  )
}
