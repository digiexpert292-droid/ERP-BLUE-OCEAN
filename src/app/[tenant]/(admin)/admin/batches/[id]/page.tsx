import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  CalendarCheck,
  CalendarRange,
  DoorOpen,
  Monitor,
  UserPlus,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SectionTitle } from "@/components/shared/info-list"
import { PersonCell } from "@/components/shared/person-cell"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { getContext } from "@/server/context/context"
import { getBatch } from "@/server/modules/academics/batches"
import { canDo } from "@/server/guards/guards"
import { batchRates } from "@/server/modules/schedule/attendance-stats"
import { trainerChoices } from "@/server/modules/trainers/trainers"
import {
  AssignTrainerButton,
  BatchActions,
} from "@/components/academics/batch-forms"
import { listIntakes } from "@/server/modules/academics/batches"
import { listCourses } from "@/server/modules/academics/courses"
import { listRooms } from "@/server/modules/academics/rooms"

export const metadata: Metadata = { title: "Batch" }

async function BatchPageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getContext()
  const [b, trainerOptions] = await Promise.all([
    getBatch(ctx, id),
    trainerChoices(ctx),
  ])
  if (!b) notFound()
  const canEdit = await canDo(ctx, "courses", "full")
  const [courses, intakes, rooms] = canEdit
    ? await Promise.all([listCourses(ctx), listIntakes(ctx), listRooms(ctx)])
    : [[], [], []]
  const attendance = (await canDo(ctx, "attendance", "view"))
    ? (await batchRates(ctx, [b.id])).get(b.id)
    : undefined
  const avg = attendance?.rate ?? null

  const { room, roster, slots, trainers } = b
  return (
    <>
      <ProfileHeader
        backHref="/admin/batches"
        backLabel="Intakes & batches"
        icon={Users}
        title={b.code}
        subtitle={b.course.name}
        badges={
          <StatusBadge
            status={b.status}
            tone={b.status === "Running" ? "success" : "info"}
          />
        }
        actions={
          <>
            <Button
              nativeButton={false}
              render={<Link href={`/admin/enrolments/new?batch=${b.id}`} />}
            >
              <UserPlus /> Enrol student
            </Button>
            {canEdit && (
              <BatchActions
                batch={b}
                courses={courses
                  .filter(
                    (c) => c.status !== "Archived" || c.id === b.course.id,
                  )
                  .map((c) => ({
                    value: c.id,
                    label: `${c.code} · ${c.name}`,
                  }))}
                intakes={intakes.map((i) => ({ value: i.id, label: i.name }))}
                rooms={rooms.map((r) => ({ value: r.id, label: r.name }))}
              />
            )}
          </>
        }
        meta={[
          {
            icon: CalendarRange,
            label: `${b.intake} · ${b.start} – ${b.end}`,
          },
          room
            ? {
                icon: room.type === "Online" ? Monitor : DoorOpen,
                label: `${room.name} (${room.type.toLowerCase()})`,
              }
            : { icon: DoorOpen, label: "No room yet" },
          { icon: Users, label: b.mode },
        ]}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Students"
          value={`${roster.length} / ${b.capacity}`}
          icon={Users}
          hint={`${b.capacity - roster.length} seats left`}
        />
        <StatCard
          label="Average attendance"
          value={avg === null ? "—" : `${avg}%`}
          icon={CalendarCheck}
          tone={avg !== null && avg < 75 ? "danger" : "success"}
          hint={
            attendance
              ? `${attendance.sessions} classes marked`
              : "Shown once attendance is recorded"
          }
        />
        <StatCard
          label="Classes per week"
          value={String(slots.length)}
          icon={CalendarRange}
          tone="ocean"
        />
        <StatCard
          label="Trainers"
          value={String(trainers.length)}
          icon={Users}
          tone="navy"
          hint={trainers.length > 1 ? "co-trained" : undefined}
        />
      </div>

      <Tabs defaultValue="students">
        <TabsList className="mb-4">
          <TabsTrigger value="students" className="px-3">
            Students
          </TabsTrigger>
          <TabsTrigger value="trainers" className="px-3">
            Trainers
          </TabsTrigger>
          <TabsTrigger value="timetable" className="px-3">
            Timetable
          </TabsTrigger>
        </TabsList>

        <TabsContent value="students">
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roster.length ? (
                  roster.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <PersonCell
                          name={s.name}
                          sub={s.studentNo}
                          href={`/admin/students/${s.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {s.phone}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No students enrolled yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="trainers">
          <div className="grid gap-4 sm:grid-cols-2">
            {trainers.map((t) => (
              <Card key={t.id} className="gap-3 p-5">
                <PersonCell
                  name={t.name}
                  sub={t.subjects}
                  href={`/admin/trainers/${t.id}`}
                />
                <StatusBadge
                  status={t.isMain ? "Main trainer" : "Co-trainer"}
                  tone={t.isMain ? "info" : "neutral"}
                  className="w-fit"
                />
              </Card>
            ))}
            <Card className="grid place-items-center gap-2 border-dashed p-5 text-center">
              <p className="text-sm text-muted-foreground">
                {trainers.length
                  ? "Add a co-trainer to share this batch."
                  : "This batch has no trainer yet."}
              </p>
              <AssignTrainerButton
                batchId={b.id}
                trainers={trainerOptions
                  .filter((o) => !trainers.some((t) => t.id === o.id))
                  .map((o) => ({
                    value: o.id,
                    label: `${o.name} · ${o.subjects}`,
                  }))}
              />
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="timetable">
          <Card>
            <CardContent>
              <SectionTitle
                title="Weekly classes"
                description="Classes are scheduled in the timetable."
              />
              {slots.length ? (
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {slots.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center gap-3 rounded-lg border p-3"
                    >
                      <span className="grid size-10 place-items-center rounded-lg bg-wave-100 text-sm font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                        {s.day}
                      </span>
                      <div>
                        <p className="text-sm font-medium tabular-nums">
                          {s.start} – {s.end}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {s.room}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No classes scheduled yet.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// The record is read from the URL, so it streams in behind a skeleton and
// client navigation to this page stays instant.
export default function BatchPage({
  params,
}: PageProps<"/[tenant]/admin/batches/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <BatchPageContent params={params} />
    </Suspense>
  )
}
