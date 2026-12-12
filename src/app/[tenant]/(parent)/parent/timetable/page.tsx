import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarDays } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { ChildHeading, NoChildren } from "@/components/parent/children"
import { SessionList } from "@/components/schedule/session-list"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { listSessions } from "@/server/modules/schedule/sessions"
import { ownChildren } from "@/server/modules/students/own"

export const metadata: Metadata = { title: "Classes" }

async function ChildrenClasses() {
  const ctx = await getContext()
  const today = campusToday()
  const [children, sessions] = await Promise.all([
    ownChildren(ctx),
    listSessions(ctx, { from: today, to: addDays(today, 13) }),
  ])
  if (!children.length) return <NoChildren />
  return (
    <div className="grid gap-10">
      {children.map((c) => {
        const mine = sessions.filter((s) => s.batchId === c.batch?.id)
        return (
          <section key={c.id} className="grid gap-4">
            <ChildHeading child={c} />
            {mine.length ? (
              <Card className="gap-0 py-0">
                <CardContent className="p-4">
                  <SessionList sessions={mine} showDate />
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No classes in the next two weeks"
              />
            )}
          </section>
        )
      })}
    </div>
  )
}

export default function ParentTimetablePage() {
  return (
    <>
      <PageHeader
        title="Classes"
        description="Classes in the next two weeks, with any changes or cancellations."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <ChildrenClasses />
      </Suspense>
    </>
  )
}
