import type { Metadata } from "next"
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
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  StudentsTable,
  type StudentRow,
} from "@/components/people/students-table"
import {
  batchById,
  intakeById,
  programmeOf,
  programmes,
} from "@/lib/mock/academics"
import { feeSummaryFor } from "@/lib/mock/finance"
import { students } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Students" }

export default function StudentsPage() {
  const rows: StudentRow[] = students.map((s) => {
    const batch = batchById(s.batchId)
    const fee = feeSummaryFor(s)
    return {
      id: s.id,
      name: s.name,
      programme: programmeOf(batch.courseId).short,
      batch: batch.code,
      intake: intakeById(batch.intakeId).name,
      attendance: s.attendance,
      feeStatus: fee.status,
      balance: fee.balance,
      currency: fee.currency,
      status: s.status,
    }
  })
  const active = students.filter((s) => s.status === "Active").length
  const low = students.filter(
    (s) => s.attendance > 0 && s.attendance < 75,
  ).length
  const overdue = rows.filter((r) => r.feeStatus === "Overdue").length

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
          value={String(students.length)}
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
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <StudentsTable
            data={rows}
            programmes={programmes.map((p) => p.short)}
          />
        </CardContent>
      </Card>
    </>
  )
}
