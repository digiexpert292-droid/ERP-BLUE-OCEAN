import type { Metadata } from "next"
import Link from "next/link"
import { ClipboardList, Clock, Percent, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  EnrolmentsTable,
  type EnrolmentRow,
} from "@/components/academics/enrolments-table"
import {
  batchById,
  courseById,
  intakeById,
  intakes,
} from "@/lib/mock/academics"
import { enrolments, studentById } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Enrolments" }

export default function EnrolmentsPage() {
  const rows: EnrolmentRow[] = enrolments.map((e) => {
    const batch = batchById(e.batchId)
    return {
      id: e.id,
      studentId: e.studentId,
      student: studentById(e.studentId)!.name,
      course: courseById(batch.courseId).name,
      batch: batch.code,
      intake: intakeById(batch.intakeId).name,
      date: e.date,
      net: e.invoiceTotal - e.discount,
      discount: e.discount,
      status: e.status,
    }
  })

  return (
    <>
      <PageHeader
        title="Enrolments"
        description="Enrolling a student into a batch creates their fee invoice and instalments."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/enrolments/new" />}
          >
            <Plus /> New enrolment
          </Button>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Enrolments"
          value={String(enrolments.length)}
          icon={ClipboardList}
        />
        <StatCard
          label="Pending first payment"
          value={String(
            enrolments.filter((e) => e.status === "Pending payment").length,
          )}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="With scholarship"
          value={String(enrolments.filter((e) => e.discount > 0).length)}
          icon={Percent}
          tone="success"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <EnrolmentsTable data={rows} intakes={intakes.map((i) => i.name)} />
        </CardContent>
      </Card>
    </>
  )
}
