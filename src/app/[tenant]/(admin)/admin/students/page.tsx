import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  GraduationCap,
  Plus,
  Upload,
  UserCheck,
  WalletCards,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StudentsTable } from "@/components/people/students-table"
import { getContext } from "@/server/context/context"
import { listStudents } from "@/server/modules/students/students"

export const metadata: Metadata = { title: "Students" }

async function Students() {
  const rows = await listStudents(await getContext())
  const active = rows.filter((s) => s.status === "Active").length
  const low = rows.filter((s) => s.attendance > 0 && s.attendance < 75).length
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
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="All students"
          value={String(rows.length)}
          icon={GraduationCap}
        />
        <StatCard
          label="Active"
          value={String(active)}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Below 75% attendance"
          value={String(low)}
          icon={AlertTriangle}
          tone="warning"
        />
        <StatCard
          label="Fees overdue"
          value={String(overdue)}
          icon={WalletCards}
          tone="danger"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No students yet"
          description="Add a student, or import a list from a CSV file."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <StudentsTable data={rows} programmes={programmes} />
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
