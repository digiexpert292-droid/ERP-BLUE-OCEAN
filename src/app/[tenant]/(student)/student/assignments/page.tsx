import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, ChevronRight } from "lucide-react"
import { Suspense } from "react"
import { CalendarClock as DueIcon } from "lucide-react"
import { Card } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myAssignments } from "@/server/modules/lms/submissions"

export const metadata: Metadata = { title: "Assignments" }

export default function StudentAssignmentsPage() {
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Upload your work before the due date and read your feedback."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <AssignmentGroups />
      </Suspense>
    </>
  )
}

async function AssignmentGroups() {
  const mine = (await myAssignments(await getContext())).map((a) => ({
    a,
    sub: { status: a.submission, marks: a.marks },
  }))
  // Read after the request data, so the page is never pre-built with a date.
  const today = campusToday()
  if (!mine.length)
    return (
      <EmptyState
        icon={DueIcon}
        title="No assignments yet"
        description="Work your trainers set for your batch appears here."
      />
    )
  const groups = [
    {
      title: "To do",
      list: mine.filter(
        ({ a, sub }) => sub.status === "Not submitted" && a.status !== "Closed",
      ),
    },
    {
      title: "Submitted",
      list: mine.filter(
        ({ sub }) => sub.status === "Submitted" || sub.status === "Late",
      ),
    },
    {
      title: "Marked",
      list: mine.filter(({ sub }) => sub.status === "Marked"),
    },
    {
      title: "Missed",
      list: mine.filter(
        ({ a, sub }) => sub.status === "Not submitted" && a.status === "Closed",
      ),
    },
  ]

  return (
    <div className="grid gap-6">
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.title}>
              <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {g.title} ({g.list.length})
              </h2>
              <Card className="gap-0 p-0">
                <ul className="divide-y">
                  {g.list.map(({ a, sub }) => (
                    <li key={a.id}>
                      <Link
                        href={`/student/assignments/${a.id}`}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{a.title}</p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock className="size-3" /> Due{" "}
                            {formatDate(a.due, {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            })}
                            {a.due >= today &&
                              a.due <= addDays(today, 3) &&
                              sub.status === "Not submitted" &&
                              " · due soon"}
                          </p>
                        </div>
                        {sub.status === "Marked" ? (
                          <span className="text-sm font-semibold tabular-nums">
                            {sub.marks}/{a.maxMarks}
                          </span>
                        ) : (
                          <StatusBadge
                            status={sub.status}
                            tone={
                              sub.status === "Late"
                                ? "warning"
                                : sub.status === "Not submitted"
                                  ? "neutral"
                                  : "info"
                            }
                          />
                        )}
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ),
      )}
    </div>
  )
}
