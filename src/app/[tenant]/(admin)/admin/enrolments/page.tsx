import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { CheckCircle2, ClipboardList, Clock, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { EnrolmentsTable } from "@/components/academics/enrolments-table"
import { getContext } from "@/server/context/context"
import { listEnrolments } from "@/server/modules/enrolments/enrolments"

export const metadata: Metadata = { title: "Enrolments" }

async function Enrolments() {
  const rows = await listEnrolments(await getContext())
  const intakes = [...new Set(rows.map((r) => r.intake))].sort()

  return (
    <>
      <PageHeader
        title="Enrolments"
        description="Each enrolment puts a student in a batch. Fee invoices are added once fees are set up."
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
          value={String(rows.length)}
          icon={ClipboardList}
        />
        <StatCard
          label="Awaiting first payment"
          value={String(
            rows.filter((e) => e.status === "Awaiting payment").length,
          )}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Active"
          value={String(rows.filter((e) => e.status === "Active").length)}
          icon={CheckCircle2}
          tone="success"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No enrolments yet"
          description="Enrol a student in a batch to start their studies."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <EnrolmentsTable data={rows} intakes={intakes} />
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default function EnrolmentsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Enrolments />
    </Suspense>
  )
}
