import type { Metadata } from "next"
import { CalendarRange, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  BatchesTable,
  type BatchRow,
} from "@/components/academics/academic-tables"
import {
  batches,
  courseById,
  intakeById,
  intakes,
  roomById,
} from "@/lib/mock/academics"
import { studentsInBatch, trainerById } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Intakes & batches" }

export default function BatchesPage() {
  const rows: BatchRow[] = batches.map((b) => ({
    id: b.id,
    code: b.code,
    course: courseById(b.courseId).name,
    intake: intakeById(b.intakeId).name,
    mode: b.mode,
    trainers: b.trainerIds.map((t) => trainerById(t)?.name).join(", "),
    students: studentsInBatch(b.id).length,
    capacity: b.capacity,
    room: roomById(b.roomId).name,
    start: b.start,
    status: b.status,
  }))

  return (
    <>
      <PageHeader
        title="Intakes & batches"
        description="Two intakes a year — Spring (Feb–Mar) and Fall (Sep–Oct). Each batch is one class group."
        actions={
          <Button>
            <Plus /> Create batch
          </Button>
        }
      />
      <div className="mb-4 grid gap-4 md:grid-cols-3">
        {intakes.map((i) => {
          const own = batches.filter((b) => b.intakeId === i.id)
          const enrolled = own.reduce(
            (n, b) => n + studentsInBatch(b.id).length,
            0,
          )
          return (
            <Card key={i.id} className="gap-2 p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <CalendarRange className="size-4 text-ocean-500" /> {i.name}
                </span>
                <StatusBadge
                  status={i.status}
                  tone={i.status === "Running" ? "success" : "info"}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                {i.start} – {i.end}
              </p>
              <p className="text-sm">
                <span className="font-semibold tabular-nums">{own.length}</span>{" "}
                batches ·{" "}
                <span className="font-semibold tabular-nums">{enrolled}</span>{" "}
                students
              </p>
            </Card>
          )
        })}
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <BatchesTable data={rows} intakes={intakes.map((i) => i.name)} />
        </CardContent>
      </Card>
    </>
  )
}
