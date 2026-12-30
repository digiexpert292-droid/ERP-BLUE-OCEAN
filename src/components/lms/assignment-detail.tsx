import { CalendarClock, ClipboardList, FileText, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { AssignmentActions } from "@/components/lms/assignment-actions"
import { SubmissionsMarker } from "@/components/lms/submissions-marker"
import type { Rubric } from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import type {
  AssignmentDetail as Detail,
  BatchUnits,
} from "@/server/modules/lms/assignments"

/** Assignment brief plus its roster; shared by admin and trainer. */
export function AssignmentDetail({
  assignment: a,
  portal,
  batches,
  rubrics,
  today,
}: {
  assignment: Detail
  portal: "admin" | "trainer"
  batches: BatchUnits[]
  rubrics: Rubric[]
  today: string
}) {
  return (
    <>
      <ProfileHeader
        backHref={`/${portal}/assignments`}
        backLabel="Assignments"
        icon={ClipboardList}
        title={a.title}
        subtitle={`${a.batchCode} · ${a.unit}`}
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
          { icon: FileText, label: `${a.maxMarks} marks · one file` },
          { icon: Users, label: `${a.roster.length} students` },
        ]}
        actions={
          a.canEdit ? (
            <AssignmentActions
              values={{
                id: a.id,
                batchId: a.batchId,
                unit: a.unit,
                title: a.title,
                instructions: a.instructions,
                due: a.due,
                maxMarks: a.maxMarks,
                rubricId: a.rubric?.id ?? null,
                allowLate: a.allowLate,
                latePenaltyPercent: a.latePenaltyPercent,
                status: a.status === "Draft" ? "Draft" : "Published",
              }}
              status={a.status}
              // The batch is fixed; a finished one still needs its own entry.
              batches={
                batches.some((b) => b.id === a.batchId)
                  ? batches
                  : [
                      ...batches,
                      { id: a.batchId, code: a.batchCode, units: [a.unit] },
                    ]
              }
              rubrics={rubrics.map((r) => ({ id: r.id, title: r.title }))}
              today={today}
              canDelete={a.canDelete}
            />
          ) : undefined
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <SubmissionsMarker
          submissions={a.roster}
          maxMarks={a.maxMarks}
          assignmentTitle={a.title}
          canMark={a.canMark}
          linkStudents={portal === "admin"}
          rubric={a.rubric}
          latePercent={a.allowLate ? a.latePenaltyPercent : 0}
        />
        <Card className="h-fit">
          <CardContent className="grid gap-2">
            <h2 className="font-semibold">Brief</h2>
            <p className="text-sm whitespace-pre-line text-muted-foreground">
              {a.instructions || "No instructions."}
            </p>
            <ul className="mt-2 grid gap-1 border-t pt-3 text-sm">
              {a.rubric && <li>Marked with the “{a.rubric.title}” rubric</li>}
              <li>
                {a.allowLate
                  ? `Late work accepted, −${a.latePenaltyPercent}% off`
                  : "Late work not accepted"}
              </li>
              <li>Students can replace their file until it is marked</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
