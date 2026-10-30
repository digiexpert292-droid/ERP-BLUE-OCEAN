import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, ChevronRight } from "lucide-react"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { assignments, submissionsFor } from "@/lib/mock/lms"
import { CURRENT_STUDENT_ID, studentById } from "@/lib/mock/people"
import { TODAY, addDays, formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Assignments" }

export default function StudentAssignmentsPage() {
  const me = studentById(CURRENT_STUDENT_ID)!
  const mine = assignments
    .filter((a) => a.batchId === me.batchId && a.status !== "Draft")
    .map((a) => ({
      a,
      sub: submissionsFor(a).find((s) => s.studentId === me.id)!,
    }))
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
    <>
      <PageHeader
        title="Assignments"
        description="Upload your work before the due date and read your feedback."
      />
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
                              {a.due >= TODAY &&
                                a.due <= addDays(TODAY, 3) &&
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
    </>
  )
}
