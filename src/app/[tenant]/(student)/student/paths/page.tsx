import type { Metadata } from "next"
import { Award, CheckCircle2, Circle, PlayCircle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { getContext } from "@/server/context/context"
import { myPaths } from "@/server/modules/engagement/paths"

export const metadata: Metadata = { title: "Learning paths" }

async function Paths() {
  const paths = await myPaths(await getContext())
  if (!paths.length)
    return (
      <EmptyState
        icon={Award}
        title="No learning paths yet"
        description="Paths your institute sets up appear here."
      />
    )
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {paths.map((p) => {
        const pr = p.progress
        const done = new Set(p.done)
        return (
          <Card key={p.id}>
            <CardContent className="grid gap-4">
              <SectionTitle
                title={p.title}
                description={p.description}
                action={
                  pr.certificate ? (
                    <StatusBadge status="Certificate ready" tone="success" />
                  ) : undefined
                }
              />
              <div>
                <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                  <span>
                    {pr.requiredDone} of {pr.required} required courses
                  </span>
                  <span className="tabular-nums">{pr.percent}%</span>
                </div>
                <Progress value={pr.percent} />
              </div>
              <ol className="grid gap-2">
                {p.courses.map((c) => {
                  const finished = done.has(c.courseId)
                  const studying = p.current.includes(c.courseId) && !finished
                  return (
                    <li
                      key={c.courseId}
                      className="flex items-center gap-3 text-sm"
                    >
                      {finished ? (
                        <CheckCircle2 className="size-5 shrink-0 text-success" />
                      ) : studying ? (
                        <PlayCircle className="size-5 shrink-0 text-ocean-500" />
                      ) : (
                        <Circle className="size-5 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 flex-1">
                        {p.names[c.courseId] ?? "Course"}
                      </span>
                      {studying && (
                        <StatusBadge status="Studying now" tone="info" />
                      )}
                      {!c.required && (
                        <StatusBadge status="Optional" tone="neutral" />
                      )}
                    </li>
                  )
                })}
                <li className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Award className="size-5 shrink-0" /> {p.certificate}
                </li>
              </ol>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export default function StudentPathsPage() {
  return (
    <>
      <PageHeader
        title="Learning paths"
        description="Courses that build on each other. Finish the required ones to earn the path certificate."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Paths />
      </Suspense>
    </>
  )
}
