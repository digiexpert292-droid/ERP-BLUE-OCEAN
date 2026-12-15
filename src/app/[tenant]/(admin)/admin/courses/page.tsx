import type { Metadata } from "next"
import { Suspense } from "react"
import { GraduationCap } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { CoursesTable } from "@/components/academics/academic-tables"
import {
  AddCourseButton,
  AddProgrammeButton,
  ProgrammeActions,
} from "@/components/academics/course-forms"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listCourses, listProgrammes } from "@/server/modules/academics/courses"

export const metadata: Metadata = { title: "Programmes & courses" }

async function Courses() {
  const ctx = await getContext()
  const [programmes, courses, canEdit] = await Promise.all([
    listProgrammes(ctx),
    listCourses(ctx),
    canDo(ctx, "courses", "full"),
  ])
  const pathways = [...new Set(courses.map((c) => c.pathway))].sort()

  return (
    <>
      <PageHeader
        title="Programmes & courses"
        description="Qualification levels and the courses offered under each."
        actions={
          canEdit && (
            <>
              <AddProgrammeButton />
              <AddCourseButton programmes={programmes} />
            </>
          )
        }
      />

      {programmes.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No programmes yet"
          description="Add a programme (e.g. BTEC Level 4 HNC) first, then its courses."
        />
      ) : (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {programmes.map((p) => (
              <Card key={p.id} className="relative gap-1 overflow-hidden p-5">
                <span className="absolute -top-3 -right-1 font-display text-7xl font-bold text-wave-100 dark:text-wave-400/10">
                  {p.level}
                </span>
                <p className="relative text-xs font-semibold tracking-wider text-ocean-500 uppercase dark:text-wave-400">
                  Level {p.level}
                  {p.duration && ` · ${p.duration}`}
                </p>
                <h3 className="relative font-semibold">{p.short}</h3>
                <p className="relative text-sm text-muted-foreground">
                  {p.equivalent}
                </p>
                <p className="relative mt-2 text-xs text-muted-foreground">
                  {p.courses} course{p.courses === 1 ? "" : "s"}
                  {p.progression && ` · next: ${p.progression}`}
                </p>
                {canEdit && <ProgrammeActions programme={p} />}
              </Card>
            ))}
          </div>

          <Card className="gap-0 py-0">
            <CardContent className="p-4">
              <CoursesTable
                data={courses}
                programmes={programmes.map((p) => p.short)}
                pathways={pathways}
              />
            </CardContent>
          </Card>
        </>
      )}
    </>
  )
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Courses />
    </Suspense>
  )
}
