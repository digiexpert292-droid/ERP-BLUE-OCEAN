import {
  CalendarDays,
  Clock,
  DoorOpen,
  History,
  Monitor,
  Presentation,
  UserRound,
  Video,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { AttendanceMarker } from "@/components/schedule/attendance-marker"
import {
  ClassRecordPanel,
  SessionActions,
} from "@/components/schedule/session-panels"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { batchById, courseById, roomById } from "@/lib/mock/academics"
import { slots } from "@/lib/mock/schedule"
import {
  NOW_TIME,
  attendanceFor,
  trainerName,
  type ClassSession,
} from "@/lib/mock/sessions"
import { TODAY, campusInstant, formatDate, minutes } from "@/lib/time"

type SessionDetailProps = {
  session: ClassSession
  portal: "admin" | "trainer"
  /** Trainer switch "Edit attendance after 24 hours". */
  canEditLate?: boolean
}

function lockReason(
  s: ClassSession,
  portal: SessionDetailProps["portal"],
  canEditLate: boolean,
) {
  if (s.status === "Cancelled")
    return "This class was cancelled, so attendance is not taken."
  const notStarted =
    s.date > TODAY || (s.date === TODAY && minutes(s.start) > minutes(NOW_TIME))
  if (notStarted) return "Attendance opens when the class starts."
  const hoursSinceEnd =
    (campusInstant(TODAY, NOW_TIME).getTime() -
      campusInstant(s.date, s.end).getTime()) /
    3_600_000
  if (portal === "trainer" && hoursSinceEnd > 24 && !canEditLate)
    return "More than 24 hours have passed. Ask the coordinator to change this attendance."
  return undefined
}

/** Shared by the admin and trainer class pages. */
export function SessionDetail({
  session: s,
  portal,
  canEditLate = false,
}: SessionDetailProps) {
  const batch = batchById(s.batchId)
  const course = courseById(batch.courseId)
  const room = roomById(s.roomId)
  const upcoming = s.status === "Scheduled" || s.status === "Live"

  return (
    <>
      <ProfileHeader
        backHref={portal === "admin" ? "/admin/classes" : "/trainer"}
        backLabel={portal === "admin" ? "Classes" : "Today"}
        icon={Presentation}
        title={s.topic}
        subtitle={`${batch.code} · ${course.name}`}
        badges={<StatusBadge status={s.status} />}
        meta={[
          {
            icon: CalendarDays,
            label: formatDate(s.date, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }),
          },
          {
            icon: room.type === "Online" ? Monitor : DoorOpen,
            label: room.name,
          },
          { icon: UserRound, label: trainerName(s) },
        ]}
        actions={
          <>
            {s.joinUrl && upcoming && (
              <Button
                variant={s.status === "Live" ? "default" : "outline"}
                nativeButton={false}
                render={<a href={s.joinUrl} target="_blank" rel="noreferrer" />}
              >
                <Video /> {s.status === "Live" ? "Join now" : "Join link"}
              </Button>
            )}
            {s.status === "Scheduled" && (
              <SessionActions
                sessionId={s.id}
                batchId={s.batchId}
                date={s.date}
                start={s.start}
                end={s.end}
                roomId={s.roomId}
                trainerIds={batch.trainerIds}
                slots={slots}
              />
            )}
          </>
        }
      />

      <Card className="mb-4 gap-0 py-0">
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
          <span className="inline-flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" />
            <ZonedRange date={s.date} start={s.start} end={s.end} />
            <span className="text-xs text-muted-foreground">
              ({s.start}–{s.end} PKT)
            </span>
          </span>
          {s.joinUrl && (
            <span className="inline-flex min-w-0 items-center gap-2">
              <Video className="size-4 text-muted-foreground" />
              <a
                href={s.joinUrl}
                target="_blank"
                rel="noreferrer"
                className="truncate text-ocean-500 hover:underline dark:text-wave-400"
              >
                {s.joinUrl}
              </a>
            </span>
          )}
          {s.rescheduledFrom && (
            <span className="inline-flex items-center gap-2 text-warning">
              <History className="size-4" /> Moved from {s.rescheduledFrom} PKT
            </span>
          )}
          {s.cancelReason && (
            <span className="inline-flex items-center gap-2 text-destructive">
              Cancelled: {s.cancelReason}
            </span>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <AttendanceMarker
          initial={attendanceFor(s)}
          lockedReason={lockReason(s, portal, canEditLate)}
          linkStudents={portal === "admin"}
        />
        <ClassRecordPanel
          recordingUrl={s.recordingUrl}
          notes={s.notes}
          editable={s.status === "Completed" || s.status === "Live"}
        />
      </div>
    </>
  )
}
