import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Award, BookOpen, Layers, Users, Wallet } from "lucide-react"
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
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { CourseActions } from "@/components/academics/course-forms"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { getCourse, listProgrammes } from "@/server/modules/academics/courses"

export const metadata: Metadata = { title: "Course" }

async function CoursePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getContext()
  const [c, canEdit] = await Promise.all([
    getCourse(ctx, id),
    canDo(ctx, "courses", "full"),
  ])
  if (!c) notFound()
  const programmes = canEdit ? await listProgrammes(ctx) : []
  const programme = c.programme
  const enrolled = c.batches.reduce((n, b) => n + b.students, 0)

  return (
    <>
      <ProfileHeader
        backHref="/admin/courses"
        backLabel="Programmes & courses"
        icon={BookOpen}
        title={c.name}
        subtitle={`${c.code} · ${programme.name}`}
        badges={<StatusBadge status={c.status} />}
        actions={
          canEdit && <CourseActions course={c} programmes={programmes} />
        }
        meta={[
          {
            icon: Layers,
            label: `Level ${programme.level}${programme.duration ? ` · ${programme.duration}` : ""}`,
          },
          { icon: Award, label: `${c.credits} credits` },
        ]}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Units" value={String(c.units.length)} icon={Layers} />
        <StatCard
          label="Batches"
          value={String(c.batches.length)}
          icon={BookOpen}
          tone="ocean"
        />
        <StatCard
          label="Students"
          value={String(enrolled)}
          icon={Users}
          tone="success"
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4">
          <TabsTrigger value="overview" className="px-3">
            Overview
          </TabsTrigger>
          <TabsTrigger value="units" className="px-3">
            Units
          </TabsTrigger>
          <TabsTrigger value="fees" className="px-3">
            Fee plan
          </TabsTrigger>
          <TabsTrigger value="batches" className="px-3">
            Batches
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card>
            <CardContent>
              <SectionTitle title="About this course" />
              <InfoList
                columns={3}
                items={[
                  { label: "Qualification", value: programme.name },
                  { label: "Pathway", value: c.pathway },
                  {
                    label: "Equivalent to",
                    value: programme.equivalent || "—",
                  },
                  { label: "Duration", value: programme.duration || "—" },
                  { label: "Progression", value: programme.progression || "—" },
                  { label: "Credits", value: String(c.credits) },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="units">
          <Card>
            <CardContent>
              <SectionTitle
                title="Units"
                description="Lessons and materials for each unit are added in the LMS."
              />
              {c.units.length ? (
                <ol className="grid gap-2 sm:grid-cols-2">
                  {c.units.map((u, i) => (
                    <li
                      key={`${i}-${u}`}
                      className="flex items-center gap-3 rounded-lg border p-3"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-wave-100 text-sm font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                        {i + 1}
                      </span>
                      <span className="text-sm font-medium">{u}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No units yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fees">
          <EmptyState
            icon={Wallet}
            title="No fee plan yet"
            description="Fee plans are set up in Finance › Fee plans once fees move to the database."
          />
        </TabsContent>

        <TabsContent value="batches">
          <Card className="gap-0 py-0">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead>Intake</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.batches.length ? (
                  c.batches.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <Link
                          href={`/admin/batches/${b.id}`}
                          className="font-medium hover:text-ocean-500"
                        >
                          {b.code}
                        </Link>
                      </TableCell>
                      <TableCell>{b.intake}</TableCell>
                      <TableCell>{b.mode}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {b.students}/{b.capacity}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={b.status}
                          tone={b.status === "Running" ? "success" : "info"}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No batches yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// The record is read from the URL, so it streams in behind a skeleton.
export default function CoursePage({
  params,
}: PageProps<"/[tenant]/admin/courses/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CoursePageContent params={params} />
    </Suspense>
  )
}
