import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { Clock, MailCheck, Plus, Presentation, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { TrainersTable } from "@/components/people/trainers-table"
import { getContext } from "@/server/context/context"
import { listTrainers } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "Trainers" }

async function Trainers() {
  const rows = await listTrainers(await getContext())
  const invited = rows.filter((t) => t.status === "Invited").length

  return (
    <>
      <PageHeader
        title="Trainers"
        description="Teachers and visiting faculty. Each trainer sees only the batches assigned to them."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/trainers/new" />}
          >
            <Plus /> Add trainer
          </Button>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Trainers"
          value={String(rows.length)}
          icon={Presentation}
        />
        <StatCard
          label="Active"
          value={String(rows.filter((t) => t.status === "Active").length)}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Hours taught (this month)"
          value={String(rows.reduce((a, t) => a + t.hours, 0))}
          icon={Clock}
          tone="ocean"
        />
        <StatCard
          label="Invited, not signed in yet"
          value={String(invited)}
          icon={MailCheck}
          tone="navy"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={Presentation}
          title="No trainers yet"
          description="Add a trainer to invite them and assign their batches."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <TrainersTable data={rows} />
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default function TrainersPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Trainers />
    </Suspense>
  )
}
