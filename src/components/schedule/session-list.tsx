import Link from "next/link"
import { ClipboardCheck, Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/shared/status-badge"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { formatDate } from "@/lib/time"
import type { SessionView } from "@/server/modules/schedule/sessions"

type SessionListProps = {
  sessions: SessionView[]
  /** Base path for the class page, e.g. "/trainer/classes"; omit for no link. */
  hrefBase?: string
  showDate?: boolean
  /** Trainer view: one-tap attendance button next to Join. */
  attendanceAction?: boolean
}

/** Compact list of class sessions with join links (Today screens, dashboards). */
export function SessionList({
  sessions,
  hrefBase,
  showDate,
  attendanceAction,
}: SessionListProps) {
  if (!sessions.length) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No classes.
      </p>
    )
  }
  return (
    <ul className="divide-y">
      {sessions.map((s) => {
        const open = s.status === "Live" || s.status === "Scheduled"
        return (
          <li
            key={s.id}
            className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
          >
            <div className="w-28 shrink-0 text-sm font-semibold text-navy-700 dark:text-wave-400">
              {showDate && (
                <p className="text-xs font-medium text-muted-foreground">
                  {formatDate(s.date, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </p>
              )}
              <ZonedRange date={s.date} start={s.start} />
            </div>
            <div className="min-w-0 flex-1">
              {hrefBase ? (
                <Link
                  href={`${hrefBase}/${s.id}`}
                  className="block truncate text-sm font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                >
                  {s.topic}
                </Link>
              ) : (
                <p className="truncate text-sm font-medium">{s.topic}</p>
              )}
              <p className="truncate text-xs text-muted-foreground">
                {s.batch} · {s.room}
                {s.coverFor && ` · covering for ${s.coverFor}`}
                {attendanceAction && s.status === "Completed" && !s.marked && (
                  <span className="text-warning"> · Attendance not marked</span>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {s.status !== "Scheduled" && <StatusBadge status={s.status} />}
              {attendanceAction &&
                hrefBase &&
                (s.status === "Live" || s.status === "Completed") && (
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={`${hrefBase}/${s.id}`} />}
                  >
                    <ClipboardCheck /> Attendance
                  </Button>
                )}
              {open && s.joinUrl && (
                <Button
                  size="sm"
                  variant={s.status === "Live" ? "default" : "outline"}
                  nativeButton={false}
                  render={
                    <a href={s.joinUrl} target="_blank" rel="noreferrer" />
                  }
                >
                  <Video /> Join
                </Button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
