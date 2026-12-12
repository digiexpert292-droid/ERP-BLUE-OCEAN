import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { BookOpen, Download, FolderOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { countOf } from "@/lib/format"
import { getContext } from "@/server/context/context"
import { materialsFor } from "@/server/modules/lms/content"
import { myCourses } from "@/server/modules/lms/learning"

export const metadata: Metadata = { title: "Courses" }

async function Courses() {
  const ctx = await getContext()
  const courses = await myCourses(ctx)
  if (!courses.length)
    return (
      <EmptyState
        icon={BookOpen}
        title="No courses yet"
        description="Your course appears here once you are enrolled on a batch."
      />
    )
  const materials = await materialsFor(
    ctx.db,
    courses.map((c) => c.id),
  )

  return (
    <>
      <div className="grid gap-4">
        {courses.map((course) => (
          <Card key={course.id} className="gap-0 overflow-hidden p-0">
            <div className="bg-gradient-to-r from-navy-900 to-navy-700 p-6 text-white">
              <p className="text-xs font-semibold tracking-wider text-wave-400 uppercase">
                Level {course.level} · {course.batchCode}
              </p>
              <h2 className="mt-1 text-xl font-semibold">{course.name}</h2>
              {course.trainers.length > 0 && (
                <p className="mt-1 text-sm text-white/70">
                  Trainer: {course.trainers.join(", ")}
                </p>
              )}
            </div>
            <CardContent className="grid gap-4 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <div className="flex items-baseline justify-between text-sm">
                  <span>
                    {countOf(course.modules, "module")} ·{" "}
                    {countOf(course.lessons, "lesson")}
                  </span>
                  <span className="tabular-nums">{course.percent}%</span>
                </div>
                <Progress value={course.percent} className="mt-2" />
              </div>
              <Button
                nativeButton={false}
                render={<Link href={`/student/courses/${course.id}`} />}
              >
                <BookOpen />{" "}
                {course.done ? "Continue learning" : "Start learning"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="mt-8 mb-3 font-semibold">Resource library</h2>
      {materials.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {materials.map((m) => (
            <Card key={m.id} className="flex-row items-center gap-3 p-4">
              <FolderOpen className="size-5 text-ocean-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.title}</p>
                <p className="text-xs text-muted-foreground">
                  {m.kind} · {m.size}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                nativeButton={false}
                render={
                  <a
                    href={`/api/files/${m.fileKey}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                <Download /> Download
              </Button>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No files shared yet.</p>
      )}
    </>
  )
}

export default function StudentCoursesPage() {
  return (
    <>
      <PageHeader
        title="Courses"
        description="Your lessons, materials and progress."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Courses />
      </Suspense>
    </>
  )
}
