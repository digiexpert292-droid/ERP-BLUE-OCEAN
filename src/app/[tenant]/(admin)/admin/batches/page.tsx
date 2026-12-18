import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarRange } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { BatchesTable } from "@/components/academics/academic-tables"
import {
  AddIntakeButton,
  CreateBatchButton,
  IntakeActions,
} from "@/components/academics/batch-forms"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listBatches, listIntakes } from "@/server/modules/academics/batches"
import { listCourses } from "@/server/modules/academics/courses"
import { listRooms } from "@/server/modules/academics/rooms"

export const metadata: Metadata = { title: "Intakes & batches" }

async function Batches() {
  const ctx = await getContext()
  const [intakes, batches, courses, rooms, canEdit] = await Promise.all([
    listIntakes(ctx),
    listBatches(ctx),
    listCourses(ctx),
    listRooms(ctx),
    canDo(ctx, "courses", "full"),
  ])

  return (
    <>
      <PageHeader
        title="Intakes & batches"
        description="Two intakes a year — Spring (Feb–Mar) and Fall (Sep–Oct). Each batch is one class group."
        actions={
          canEdit && (
            <>
              <AddIntakeButton />
              <CreateBatchButton
                courses={courses
                  .filter((c) => c.status !== "Archived")
                  .map((c) => ({
                    value: c.id,
                    label: `${c.code} · ${c.name}`,
                  }))}
                intakes={intakes
                  .filter((i) => i.status !== "Closed")
                  .map((i) => ({ value: i.id, label: i.name }))}
                rooms={rooms.map((r) => ({ value: r.id, label: r.name }))}
              />
            </>
          )
        }
      />

      {intakes.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No intakes yet"
          description="Add an intake (e.g. Spring 2027) first, then create its batches."
        />
      ) : (
        <>
          <div className="mb-4 grid gap-4 md:grid-cols-3">
            {intakes.map((i) => (
              <Card key={i.id} className="gap-2 p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <CalendarRange className="size-4 text-ocean-500" /> {i.name}
                  </span>
                  <StatusBadge
                    status={i.status}
                    tone={
                      i.status === "Running"
                        ? "success"
                        : i.status === "Closed"
                          ? "neutral"
                          : "info"
                    }
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {i.start} – {i.end}
                </p>
                <p className="text-sm">
                  <span className="font-semibold tabular-nums">
                    {i.batches}
                  </span>{" "}
                  {i.batches === 1 ? "batch" : "batches"} ·{" "}
                  <span className="font-semibold tabular-nums">
                    {i.students}
                  </span>{" "}
                  {i.students === 1 ? "student" : "students"}
                </p>
                {canEdit && <IntakeActions intake={i} />}
              </Card>
            ))}
          </div>
          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <BatchesTable
                data={batches}
                intakes={intakes.map((i) => i.name)}
                canEdit={canEdit}
              />
            </CardContent>
          </Card>
        </>
      )}
    </>
  )
}

export default function BatchesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Batches />
    </Suspense>
  )
}
