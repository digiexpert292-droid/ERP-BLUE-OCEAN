import { AlertTriangle, CalendarCheck, CalendarX, Clock } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { Mark } from "@/lib/schedule-rules"
import { formatDate } from "@/lib/time"
import {
  LOW_ATTENDANCE_LIMIT as LOW,
  type StudentAttendance,
} from "@/server/modules/schedule/attendance-stats"

const tone: Record<Mark, StatusTone> = {
  Present: "success",
  Late: "warning",
  Absent: "danger",
  Excused: "info",
}

/**
 * One student's attendance: the rate, counts and every marked class.
 * `warning` is shown when the rate is below the limit.
 */
export function AttendanceRecord({
  data,
  emptyText,
  warning,
}: {
  data: StudentAttendance | null
  emptyText: string
  warning: string
}) {
  if (!data || !data.rows.length)
    return (
      <EmptyState
        icon={CalendarCheck}
        title="No attendance yet"
        description={emptyText}
      />
    )
  const low = data.rate !== null && data.rate < LOW
  return (
    <>
      {low && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {warning}
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={data.rate === null ? "—" : `${data.rate}%`}
          icon={CalendarCheck}
          tone={low ? "danger" : "success"}
        />
        <StatCard
          label="Present"
          value={String(data.counts.Present)}
          icon={CalendarCheck}
          tone="success"
        />
        <StatCard
          label="Late"
          value={String(data.counts.Late)}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Absent"
          value={String(data.counts.Absent)}
          icon={CalendarX}
          tone="danger"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="px-0">
          <ul className="divide-y">
            {data.rows.map((r) => (
              <li
                key={`${r.date}-${r.time}`}
                className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm"
              >
                <span className="w-28 font-medium">
                  {formatDate(r.date, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                <span className="min-w-0 flex-1 text-muted-foreground">
                  <span className="block">{r.topic || "Class"}</span>
                  <span className="block text-xs">
                    {r.online ? "Online" : "In person"}
                    {r.room && ` · ${r.room}`}
                  </span>
                  {r.notes && (
                    <span className="mt-1 block whitespace-pre-line text-foreground">
                      {r.notes}
                    </span>
                  )}
                  {r.recordingUrl && (
                    <a
                      href={r.recordingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs text-ocean-500 hover:underline dark:text-wave-400"
                    >
                      Watch recording
                    </a>
                  )}
                </span>
                <StatusBadge status={r.mark} tone={tone[r.mark]} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  )
}
