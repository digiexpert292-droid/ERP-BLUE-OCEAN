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
import { batches, courseById, intakeById, roomById } from "@/lib/mock/academics"
import { feeSummaryFor } from "@/lib/mock/finance"
import { studentsInBatch, trainerById } from "@/lib/mock/people"
import { slotsForBatch } from "@/lib/mock/schedule"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return batches.map((b) => ({ id: b.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/batches/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: batches.find((b) => b.id === id)?.code ?? "Batch" }
}

async function BatchPageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const b = batches.find((x) => x.id === id)
  if (!b) notFound()

  const course = courseById(b.courseId)
  const room = roomById(b.roomId)
  const roster = studentsInBatch(b.id)
  const attending = roster.filter((s) => s.attendance > 0)
  const avg = attending.length
    ? Math.round(
        attending.reduce((n, s) => n + s.attendance, 0) / attending.length,
      )
    : 0
  const slots = slotsForBatch(b.id)

  return (
    <>
      <ProfileHeader
        backHref="/admin/batches"
        backLabel="Intakes & batches"
        icon={Users}
        title={b.code}
        subtitle={course.name}
        badges={
          <StatusBadge
            status={b.status}
            tone={b.status === "Running" ? "success" : "info"}
          />
        }
        meta={[
          {
            icon: CalendarRange,
            label: `${intakeById(b.intakeId).name} · ${b.start} – ${b.end}`,
          },
          {
            icon: room.type === "Online" ? Monitor : DoorOpen,
            label: `${room.name} (${room.type.toLowerCase()})`,
          },
          { icon: Users, label: b.mode },
        ]}
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/enrolments/new" />}
          >
            <UserPlus /> Enrol student
          </Button>
        }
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
          value={avg ? `${avg}%` : "—"}
          icon={CalendarCheck}
          tone={avg && avg < 75 ? "danger" : "success"}
        />
        <StatCard
          label="Classes per week"
          value={String(slots.length)}
          icon={CalendarRange}
          tone="ocean"
        />
        <StatCard
          label="Trainers"
          value={String(b.trainerIds.length)}
          icon={Users}
          tone="navy"
          hint={b.trainerIds.length > 1 ? "co-trained" : undefined}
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
                  <TableHead>Attendance</TableHead>
                  <TableHead>Fees</TableHead>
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
                          sub={s.id}
                          href={`/admin/students/${s.id}`}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {s.phone}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "tabular-nums",
                          s.attendance &&
                            s.attendance < 75 &&
                            "font-medium text-destructive",
                        )}
                      >
                        {s.attendance ? `${s.attendance}%` : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={feeSummaryFor(s).status} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={5}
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
            {b.trainerIds.map((tid, i) => {
              const t = trainerById(tid)!
              return (
                <Card key={tid} className="gap-3 p-5">
                  <PersonCell
                    name={t.name}
                    sub={t.subjects.join(", ")}
                    href={`/admin/trainers/${t.id}`}
                  />
                  <StatusBadge
                    status={i === 0 ? "Main trainer" : "Co-trainer"}
                    tone={i === 0 ? "info" : "neutral"}
                    className="w-fit"
                  />
                </Card>
              )
            })}
            <Card className="grid place-items-center gap-2 border-dashed p-5 text-center">
              <p className="text-sm text-muted-foreground">
                {b.trainerIds.length
                  ? "Add a co-trainer to share this batch."
                  : "This batch has no trainer yet."}
              </p>
              <Button variant="outline" size="sm">
                <UserPlus /> Assign trainer
              </Button>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="timetable">
          <Card>
            <CardContent>
              <SectionTitle
                title="Weekly classes"
                description="Full timetable with clash check arrives in Step 4."
              />
              {slots.length ? (
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {slots.map((s) => (
                    <li
                      key={s.day + s.start}
                      className="flex items-center gap-3 rounded-lg border p-3"
                    >
                      <span className="grid size-10 place-items-center rounded-lg bg-wave-100 text-sm font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                        {s.day}
                      </span>
                      <div>
                        <p className="text-sm font-medium tabular-nums">
                          {s.start} – {s.end} PKT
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
