import { CalendarClock, ClipboardList, FileText, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { SubmissionsMarker } from "@/components/lms/submissions-marker"
import { batchById } from "@/lib/mock/academics"
import { submissionsFor, type Assignment } from "@/lib/mock/lms"
import { formatDate } from "@/lib/time"

/** Assignment brief plus submissions to mark; shared by admin and trainer. */
export function AssignmentDetail({
  assignment: a,
  portal,
  canMark = true,
}: {
  assignment: Assignment
  portal: "admin" | "trainer"
  canMark?: boolean
}) {
  const batch = batchById(a.batchId)
  return (
    <>
      <ProfileHeader
        backHref={`/${portal}/assignments`}
        backLabel="Assignments"
        icon={ClipboardList}
        title={a.title}
        subtitle={`${batch.code} · ${a.unit}`}
        badges={
          <StatusBadge
            status={a.status}
            tone={a.status === "Closed" ? "neutral" : undefined}
          />
        }
        meta={[
          {
            icon: CalendarClock,
            label: `Due ${formatDate(a.due, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`,
          },
          { icon: FileText, label: `${a.maxMarks} marks · one PDF` },
          { icon: Users, label: `${submissionsFor(a).length} students` },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <SubmissionsMarker
          submissions={submissionsFor(a)}
          maxMarks={a.maxMarks}
          canMark={canMark}
          linkStudents={portal === "admin"}
        />
        <Card className="h-fit">
          <CardContent className="grid gap-2">
            <h2 className="font-semibold">Brief</h2>
            <p className="text-sm text-muted-foreground">{a.instructions}</p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
