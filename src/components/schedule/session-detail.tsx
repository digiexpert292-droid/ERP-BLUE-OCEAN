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
import { JoinLinkButton } from "@/components/schedule/join-link-button"
import {
  ClassRecordPanel,
  RestoreClassButton,
  SessionActions,
} from "@/components/schedule/session-panels"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { formatDate } from "@/lib/time"
import type { SessionDetail as Detail } from "@/server/modules/schedule/sessions"

type SessionDetailProps = {
  session: Detail
  portal: "admin" | "trainer"
  /** May take attendance (trainer switch "Take attendance"). */
  canTake: boolean
  /** Trainer switch "Edit attendance after 24 hours". */
  canEditLate?: boolean
  /** Trainer switch "Reschedule or cancel classes". */
  canSchedule: boolean
  /** May set the class's meeting link, topic, notes and recording. */
  canEditRecord: boolean
  /** Allergy or condition alerts by student id (health module on). */
  healthAlerts?: Record<string, string>
}

function lockReason(
  s: Detail,
  portal: SessionDetailProps["portal"],
  canTake: boolean,
  canEditLate: boolean,
) {
  if (s.status === "Cancelled")
    return "This class was cancelled, so attendance is not taken."
  if (!canTake) return "Taking attendance is switched off for your account."
  if (s.status === "Scheduled") return "Attendance opens when the class starts."
  if (portal === "trainer" && s.hoursSinceEnd > 24 && !canEditLate)
    return "More than 24 hours have passed. Ask the coordinator to change this attendance."
  return undefined
}

/** Shared by the admin and trainer class pages. */
export function SessionDetail({
  session: s,
  portal,
  canTake,
  canEditLate = false,
  canSchedule,
  canEditRecord,
  healthAlerts,
}: SessionDetailProps) {
  const upcoming = s.status === "Scheduled" || s.status === "Live"

  return (
    <>
      <ProfileHeader
        backHref={portal === "admin" ? "/admin/classes" : "/trainer"}
        backLabel={portal === "admin" ? "Classes" : "Today"}
        icon={Presentation}
        title={s.topic}
        subtitle={`${s.batch} · ${s.course}`}
        badges={
          <>
            <StatusBadge status={s.status} />
            {s.status === "Completed" && !s.marked && s.students > 0 && (
              <StatusBadge status="No attendance" tone="warning" />
            )}
            {s.coverFor && (
              <StatusBadge status={`Covering for ${s.coverFor}`} tone="info" />
            )}
          </>
        }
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
          { icon: s.roomOnline ? Monitor : DoorOpen, label: s.room },
          { icon: UserRound, label: s.trainers.join(", ") || "No trainer yet" },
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
            {upcoming && canEditRecord && (
              <JoinLinkButton sessionId={s.id} joinUrl={s.joinUrl} />
            )}
            {s.status === "Cancelled" &&
              canSchedule &&
              (portal === "admin" || s.hoursSinceEnd < 0) && (
                <RestoreClassButton
                  sessionId={s.id}
                  when={`${formatDate(s.date)}, ${s.start}`}
                />
              )}
            {s.status === "Scheduled" && canSchedule && (
              <SessionActions
                sessionId={s.id}
                date={s.date}
                start={s.start}
                end={s.end}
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
              <History className="size-4" /> Moved from {s.rescheduledFrom}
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
          sessionId={s.id}
          initial={s.roster}
          lockedReason={lockReason(s, portal, canTake, canEditLate)}
          linkStudents={portal === "admin"}
          healthAlerts={healthAlerts}
        />
        <ClassRecordPanel
          sessionId={s.id}
          topic={s.topic}
          recordingUrl={s.recordingUrl}
          notes={s.notes}
          editable={
            canEditRecord && (s.status === "Completed" || s.status === "Live")
          }
          switchedOff={!canEditRecord}
        />
      </div>
    </>
  )
}
