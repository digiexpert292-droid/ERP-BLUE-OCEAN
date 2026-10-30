import type { Metadata } from "next"
import { Building2, Globe2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import {
  CoursesTable,
  type CourseRow,
} from "@/components/academics/academic-tables"
import {
  academies,
  batches,
  courses,
  pathwayById,
  pathways,
  programmes,
  totalFee,
} from "@/lib/mock/academics"

export const metadata: Metadata = { title: "Programmes & courses" }

export default function CoursesPage() {
  const rows: CourseRow[] = courses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    programme: programmes.find((p) => p.id === c.programmeId)!.short,
    pathway: pathwayById(c.pathwayId).name,
    academy: academies.find((a) => a.id === c.academyId)!.name,
    units: c.units.length,
    fee: totalFee(c),
    batches: batches.filter((b) => b.courseId === c.id).length,
    status: c.status,
  }))

  return (
    <>
      <PageHeader
        title="Programmes & courses"
        description="Pearson qualifications from Level 3 to Level 7, each offered in one or more pathways."
        actions={
          <Button>
            <Plus /> Add course
          </Button>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {programmes.map((p) => {
          const count = courses.filter((c) => c.programmeId === p.id).length
          return (
            <Card key={p.id} className="relative gap-1 overflow-hidden p-5">
              <span className="absolute -top-3 -right-1 font-display text-7xl font-bold text-wave-100 dark:text-wave-400/10">
                {p.level}
              </span>
              <p className="relative text-xs font-semibold tracking-wider text-ocean-500 uppercase dark:text-wave-400">
                Level {p.level} · {p.duration}
              </p>
              <h3 className="relative font-semibold">{p.short}</h3>
              <p className="relative text-sm text-muted-foreground">
                {p.equivalent}
              </p>
              <p className="relative mt-2 text-xs text-muted-foreground">
                {count} course{count === 1 ? "" : "s"} · next: {p.progression}
              </p>
            </Card>
          )
        })}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {academies.map((a) => (
          <span
            key={a.id}
            className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm"
          >
            {a.type === "Online" ? (
              <Globe2 className="size-4 text-ocean-500" />
            ) : (
              <Building2 className="size-4 text-ocean-500" />
            )}
            {a.name}
            <span className="text-xs text-muted-foreground">{a.currency}</span>
          </span>
        ))}
      </div>

      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <CoursesTable
            data={rows}
            programmes={programmes.map((p) => p.short)}
            pathways={pathways.map((p) => p.name)}
          />
        </CardContent>
      </Card>
    </>
  )
}
