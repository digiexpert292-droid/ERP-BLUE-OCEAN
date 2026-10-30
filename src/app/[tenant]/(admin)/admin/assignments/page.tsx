import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AssignmentsManager } from "@/components/lms/assignments-manager"
import { batchesWithContent } from "@/lib/mock/lms"
import { assignmentRows, batchUnits } from "@/lib/mock/lms-views"

export const metadata: Metadata = { title: "Assignments" }

export default function AssignmentsPage() {
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Briefs, due dates, submissions and marking across all batches."
      />
      <AssignmentsManager
        rows={assignmentRows()}
        batches={batchUnits(batchesWithContent.map((b) => b.id))}
        hrefBase="/admin/assignments"
      />
    </>
  )
}
