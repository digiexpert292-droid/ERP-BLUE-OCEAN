"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCheck, Lock, Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PersonCell } from "@/components/shared/person-cell"
import { HealthAlertBadge } from "@/components/health/alert-badge"
import type { Mark } from "@/lib/schedule-rules"
import { saveAttendance } from "@/server/modules/schedule/actions"
import type { RosterRow } from "@/server/modules/schedule/sessions"
import { cn } from "@/lib/utils"

const markStyle: Record<Mark, string> = {
  Present:
    "data-[on=true]:bg-success data-[on=true]:text-white data-[on=true]:ring-success",
  Late: "data-[on=true]:bg-warning data-[on=true]:text-white data-[on=true]:ring-warning",
  Absent:
    "data-[on=true]:bg-destructive data-[on=true]:text-white data-[on=true]:ring-destructive",
  Excused:
    "data-[on=true]:bg-ocean-500 data-[on=true]:text-white data-[on=true]:ring-ocean-500",
}

const markList: Mark[] = ["Present", "Late", "Absent", "Excused"]

type AttendanceMarkerProps = {
  sessionId: string
  initial: RosterRow[]
  /** Why marking is closed, e.g. class not started, cancelled or older than 24 hours. */
  lockedReason?: string
  /** Link students to their profile (admin only). */
  linkStudents?: boolean
  /** Allergy or condition alerts by student id, shown as a badge (health module). */
  healthAlerts?: Record<string, string>
}

export function AttendanceMarker({
  sessionId,
  initial,
  lockedReason,
  linkStudents,
  healthAlerts,
}: AttendanceMarkerProps) {
  const [rows, setRows] = useState(initial)
  const [dirty, setDirty] = useState(false)
  const [saving, startSaving] = useTransition()
  const router = useRouter()
  const locked = !!lockedReason

  const save = () =>
    startSaving(async () => {
      const result = await saveAttendance({
        sessionId,
        marks: rows.flatMap((r) =>
          r.mark ? [{ studentId: r.studentId, mark: r.mark }] : [],
        ),
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setDirty(false)
      const absent = result.data.absent
      toast.success("Attendance saved", {
        description: absent
          ? `${absent} absent. Absence alerts are sent once messaging is set up.`
          : "Everyone was marked.",
      })
      router.refresh()
    })

  function set(studentId: string, mark: Mark) {
    setRows((r) =>
      r.map((x) => (x.studentId === studentId ? { ...x, mark } : x)),
    )
    setDirty(true)
  }

  const count = (m: Mark) => rows.filter((r) => r.mark === m).length
  const unmarked = rows.filter((r) => !r.mark).length

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <div>
            <h2 className="font-semibold">Attendance</h2>
            <p className="text-xs text-muted-foreground">
              {count("Present")} present · {count("Late")} late ·{" "}
              {count("Absent")} absent · {count("Excused")} excused
              {unmarked > 0 && ` · ${unmarked} not marked`}
            </p>
          </div>
          {!locked && (
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRows((r) => r.map((x) => ({ ...x, mark: "Present" })))
                  setDirty(true)
                }}
              >
                <CheckCheck /> Mark all present
              </Button>
              <Button
                size="sm"
                disabled={!dirty || unmarked > 0 || saving}
                onClick={save}
              >
                <Save /> {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          )}
        </div>

        {locked && (
          <p className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
            <Lock className="size-4" /> {lockedReason}
          </p>
        )}

        <ul className="divide-y">
          {rows.map((r) => (
            <li
              key={r.studentId}
              className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <PersonCell
                  name={r.name}
                  sub={r.studentNo}
                  href={
                    linkStudents ? `/admin/students/${r.studentId}` : undefined
                  }
                />
                <HealthAlertBadge
                  alert={healthAlerts?.[r.studentId] ?? null}
                  className="mt-1"
                />
              </div>
              <div
                className="flex gap-1"
                role="radiogroup"
                aria-label={`Attendance for ${r.name}`}
              >
                {markList.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={r.mark === m}
                    data-on={r.mark === m}
                    disabled={locked}
                    onClick={() => set(r.studentId, m)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-70",
                      markStyle[m],
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </li>
          ))}
          {!rows.length && (
            <li className="p-6 text-center text-sm text-muted-foreground">
              No students in this batch.
            </li>
          )}
        </ul>
      </CardContent>
    </Card>
  )
}
