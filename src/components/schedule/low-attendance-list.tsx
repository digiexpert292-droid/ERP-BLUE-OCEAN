import { BellOff } from "lucide-react"
import { PersonCell } from "@/components/shared/person-cell"
import type { LowAttendanceRow } from "@/server/modules/schedule/attendance-stats"

/** Students under the warning limit. Alerts go out once messaging is set up (B5). */
export function LowAttendanceList({
  rows,
  limit,
}: {
  rows: LowAttendanceRow[]
  limit: number
}) {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {rows.length} student{rows.length === 1 ? "" : "s"} below {limit}%
      </p>
      {rows.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <PersonCell
                  name={r.name}
                  sub={`${r.studentNo} · ${r.batch} · guardian ${r.guardian}`}
                  href={`/admin/students/${r.id}`}
                />
              </div>
              <span className="text-sm font-semibold text-destructive tabular-nums">
                {r.rate}%
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <BellOff className="size-3.5" /> Alerts to the student, guardian and
        coordinator start once messaging is set up.
      </p>
    </div>
  )
}
