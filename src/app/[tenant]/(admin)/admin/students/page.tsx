import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { AlertTriangle, GraduationCap, Plus, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StudentsTable } from "@/components/people/students-table"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listStudents } from "@/server/modules/students/students"

export const metadata: Metadata = { title: "Students" }

async function Students() {
  const ctx = await getContext()
  // Adding and enrolling students both need full Students access.
  const [rows, canEdit] = await Promise.all([
    listStudents(ctx),
    canDo(ctx, "students", "full"),
  ])
  const low = rows.filter(
    (s) => s.attendance !== null && s.attendance < 75,
  ).length
  const overdue = rows.filter((r) => r.feeStatus === "Overdue").length
  const programmes = [
    ...new Set(rows.map((r) => r.programme).filter((p) => p !== "—")),
  ].sort()

  return (
    <>
      <PageHeader
        title="Students"
        description="Every learner across all programmes, batches and intakes."
        actions={
          canEdit && (
            <>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/admin/students/import" />}
              >
                <Upload /> Import CSV
              </Button>
              <Button
                nativeButton={false}
                render={<Link href="/admin/students/new" />}
              >
                <Plus /> Add student
              </Button>
            </>
          )
        }
      />
      {(overdue > 0 || low > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-warning/30 bg-warning/5 px-4 py-2.5 text-sm">
          <AlertTriangle className="size-4 text-warning" />
          {overdue > 0 && (
            <span>
              <b className="tabular-nums">{overdue}</b>{" "}
              {overdue === 1 ? "student has" : "students have"} overdue fees
            </span>
          )}
          {low > 0 && (
            <span>
              <b className="tabular-nums">{low}</b> below 75% attendance
            </span>
          )}
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No students yet"
          description="Add a student, or import a list from a CSV file."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <StudentsTable
              data={rows}
              programmes={programmes}
              canEnrol={canEdit}
            />
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default function StudentsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Students />
    </Suspense>
  )
}
