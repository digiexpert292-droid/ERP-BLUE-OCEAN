import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Award, BookOpen, Building2, Layers, Users, Wallet } from "lucide-react"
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
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  academies,
  batches,
  courseById,
  courses,
  intakeById,
  pathwayById,
  programmeOf,
  totalFee,
} from "@/lib/mock/academics"
import { studentsInBatch } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"

export function generateStaticParams() {
  return courses.map((c) => ({ id: c.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/courses/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: courses.find((c) => c.id === id)?.name ?? "Course" }
}

const instalmentPlan = [
  { label: "On admission", share: 0.3 },
  { label: "Month 2", share: 0.25 },
  { label: "Month 4", share: 0.25 },
  { label: "Month 6 (with exam fee)", share: 0.2 },
]

async function CoursePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!courses.some((c) => c.id === id)) notFound()
  const c = courseById(id)
  const programme = programmeOf(c.id)
  const own = batches.filter((b) => b.courseId === c.id)
  const enrolled = own.reduce((n, b) => n + studentsInBatch(b.id).length, 0)
  const total = totalFee(c)

  return (
    <>
      <ProfileHeader
        backHref="/admin/courses"
        backLabel="Programmes & courses"
        icon={BookOpen}
        title={c.name}
        subtitle={`${c.code} · ${programme.name}`}
        badges={<StatusBadge status={c.status} />}
        meta={[
          {
            icon: Layers,
            label: `Level ${programme.level} · ${programme.duration}`,
          },
          { icon: Award, label: `${c.credits} credits` },
          {
            icon: Building2,
            label: academies.find((a) => a.id === c.academyId)!.name,
          },
        ]}
        actions={<Button>Edit course</Button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units" value={String(c.units.length)} icon={Layers} />
        <StatCard
          label="Batches"
          value={String(own.length)}
          icon={BookOpen}
          tone="ocean"
        />
        <StatCard
          label="Students"
          value={String(enrolled)}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Total fee"
          value={formatMoney(total)}
          icon={Wallet}
          tone="navy"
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
                  { label: "Pathway", value: pathwayById(c.pathwayId).name },
                  { label: "Awarding body", value: "Pearson (UK)" },
                  { label: "Equivalent to", value: programme.equivalent },
                  { label: "Duration", value: programme.duration },
                  { label: "Progression", value: programme.progression },
                  {
                    label: "Assessment",
                    value: "Assignments and projects (no rote exams)",
                  },
                  {
                    label: "Study modes",
                    value: "Full-time · Part-time · Blended",
                  },
                  {
                    label: "Intakes",
                    value: "Spring (Feb–Mar) and Fall (Sep–Oct)",
                  },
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
                description="Lessons and materials for each unit are added in the LMS (Step 5)."
              />
              <ol className="grid gap-2 sm:grid-cols-2">
                {c.units.map((u, i) => (
                  <li
                    key={u}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-wave-100 text-sm font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium">{u}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fees">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardContent>
                <SectionTitle
                  title="Fee components"
                  description="Sample amounts in PKR; currencies SAR and EUR come with the finance module."
                />
                <dl className="grid gap-2 text-sm">
                  {[
                    ["Admission fee", c.fees.admission],
                    ["Tuition fee", c.fees.tuition],
                    ["Exam & registration fee", c.fees.exam],
                  ].map(([l, v]) => (
                    <div
                      key={l as string}
                      className="flex justify-between border-b pb-2"
                    >
                      <dt className="text-muted-foreground">{l}</dt>
                      <dd className="tabular-nums">
                        {formatMoney(v as number)}
                      </dd>
                    </div>
                  ))}
                  <div className="flex justify-between pt-1 font-semibold">
                    <dt>Total</dt>
                    <dd className="tabular-nums">{formatMoney(total)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <SectionTitle
                  title="Default instalment plan"
                  description="Created automatically on enrolment."
                />
                <ul className="grid gap-2 text-sm">
                  {instalmentPlan.map((p) => (
                    <li
                      key={p.label}
                      className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                    >
                      <span>{p.label}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground">
                          {p.share * 100}%
                        </span>
                        <span className="font-medium tabular-nums">
                          {formatMoney(
                            Math.round((total * p.share) / 1000) * 1000,
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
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
                {own.length ? (
                  own.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <Link
                          href={`/admin/batches/${b.id}`}
                          className="font-medium hover:text-ocean-500"
                        >
                          {b.code}
                        </Link>
                      </TableCell>
                      <TableCell>{intakeById(b.intakeId).name}</TableCell>
                      <TableCell>{b.mode}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {studentsInBatch(b.id).length}/{b.capacity}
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

// The record is read from the URL, so it streams in behind a skeleton and
// client navigation to this page stays instant.
export default function CoursePage({
  params,
}: PageProps<"/[tenant]/admin/courses/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CoursePageContent params={params} />
    </Suspense>
  )
}
