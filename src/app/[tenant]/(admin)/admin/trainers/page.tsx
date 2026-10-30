import type { Metadata } from "next"
import Link from "next/link"
import { Clock, Globe2, Plus, Presentation, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  TrainersTable,
  type TrainerRow,
} from "@/components/people/trainers-table"
import { batchesForTrainer, trainers } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Trainers" }

export default function TrainersPage() {
  const rows: TrainerRow[] = trainers.map((t) => {
    const own = batchesForTrainer(t.id)
    return {
      id: t.id,
      name: t.name,
      email: t.email,
      type: t.type,
      subjects: t.subjects.join(", "),
      batches: own.map((b) => b.code).join(", "),
      batchCount: own.length,
      hours: t.hoursThisMonth,
      city: t.city,
      status: t.status,
    }
  })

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
          value={String(trainers.length)}
          icon={Presentation}
        />
        <StatCard
          label="Active"
          value={String(trainers.filter((t) => t.status === "Active").length)}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Hours taught (Oct)"
          value={String(trainers.reduce((a, t) => a + t.hoursThisMonth, 0))}
          icon={Clock}
          tone="ocean"
        />
        <StatCard
          label="Teaching from abroad"
          value={String(
            trainers.filter((t) => !["Gujranwala", "Lahore"].includes(t.city))
              .length,
          )}
          icon={Globe2}
          tone="navy"
          hint="Spain & Portugal"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <TrainersTable data={rows} />
        </CardContent>
      </Card>
    </>
  )
}
