import type { Metadata } from "next"
import Link from "next/link"
import { BookOpen, FolderOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { PageHeader } from "@/components/shared/page-header"
import { batchById, courseById, programmeOf } from "@/lib/mock/academics"
import { lessonsForCourse, resources } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById, trainerById } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Courses" }

export default function StudentCoursesPage() {
  const student = studentById(CURRENT_STUDENT_ID)!
  const batch = batchById(student.batchId)
  const course = courseById(batch.courseId)
  const published = lessonsForCourse(course.id).filter((l) => l.published)
  // Mock history: the first two modules are done.
  const done = published.filter(
    (l) => course.units.indexOf(l.module) < 2,
  ).length

  return (
    <>
      <PageHeader
        title="Courses"
        description="Your lessons, materials and progress."
      />
      <Card className="gap-0 overflow-hidden p-0">
        <div className="bg-gradient-to-r from-navy-900 to-navy-700 p-6 text-white">
          <p className="text-xs font-semibold tracking-wider text-wave-400 uppercase">
            Level {programmeOf(course.id).level} · {batch.code}
          </p>
          <h2 className="mt-1 text-xl font-semibold">{course.name}</h2>
          <p className="mt-1 text-sm text-white/70">
            Trainer:{" "}
            {batch.trainerIds.map((t) => trainerById(t)?.name).join(", ")}
          </p>
        </div>
        <CardContent className="grid gap-4 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span>
                {course.units.length} modules · {published.length} lessons
              </span>
              <span className="tabular-nums">
                {Math.round((done / published.length) * 100)}%
              </span>
            </div>
            <Progress
              value={(done / published.length) * 100}
              className="mt-2"
            />
          </div>
          <Button
            nativeButton={false}
            render={<Link href={`/student/courses/${course.id}`} />}
          >
            <BookOpen /> Continue learning
          </Button>
        </CardContent>
      </Card>

      <h2 className="mt-8 mb-3 font-semibold">Resource library</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {resources
          .filter((r) => r.courseId === course.id)
          .map((r) => (
            <Card key={r.id} className="flex-row items-center gap-3 p-4">
              <FolderOpen className="size-5 text-ocean-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">
                  {r.kind} · {r.size}
                </p>
              </div>
              <Button size="sm" variant="ghost">
                Download
              </Button>
            </Card>
          ))}
      </div>
    </>
  )
}
