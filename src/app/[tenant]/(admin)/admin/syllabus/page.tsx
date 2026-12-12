import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { Suspense } from "react"
import { BookOpenCheck } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { SyllabusEditor } from "@/components/lms/syllabus-editor"
import { getContext } from "@/server/context/context"
import {
  syllabusCoverage,
  syllabusEditor,
} from "@/server/modules/engagement/syllabus"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Syllabus coverage" }

async function Coverage() {
  const ctx = await getContext()
  const [cards, courses] = await Promise.all([
    syllabusCoverage(ctx),
    syllabusEditor(ctx),
  ])
  return (
    <div className="grid gap-4">
      {!cards.length && (
        <EmptyState
          icon={BookOpenCheck}
          title="No syllabus yet"
          description="Type each unit's topics below; coverage shows once trainers plan their weeks."
        />
      )}
      {cards.map((b) => {
        const { all, expected } = b
        const behind = all.percent < expected
        return (
          <Card key={b.id}>
            <CardContent className="grid gap-4">
              <SectionTitle
                title={b.code}
                description={`${all.taught} of ${all.total} topics taught · ${expected}% of the course time has passed`}
                action={
                  <StatusBadge
                    status={behind ? "Behind schedule" : "On track"}
                    tone={behind ? "warning" : "success"}
                  />
                }
              />
              <ul className="grid gap-3 sm:grid-cols-2">
                {b.units.map((u) => {
                  const c = u
                  const left = u.left
                  return (
                    <li key={u.unit} className="grid gap-1.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="font-medium">{u.unit}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {c.percent}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            c.percent === 100 ? "bg-success" : "bg-ocean-500",
                          )}
                          style={{ width: `${c.percent}%` }}
                        />
                      </div>
                      {left.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Still to teach: {left.join(", ")}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </Card>
        )
      })}
      {courses.length > 0 && <SyllabusEditor courses={courses} />}
    </div>
  )
}

export default function SyllabusPage() {
  return (
    <>
      <PageHeader
        title="Syllabus coverage"
        description="How much of each course has been taught, from trainers' lesson plans."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Coverage />
      </Suspense>
    </>
  )
}
