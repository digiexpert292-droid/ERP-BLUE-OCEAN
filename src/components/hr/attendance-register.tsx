"use client"

import { useState } from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { CorrectDialog } from "@/components/hr/attendance-correct"
import { EmptyState } from "@/components/shared/empty-state"
import type { StaffMark } from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import type { MonthRow } from "@/server/modules/hr/attendance"

const cell: Record<StaffMark, string> = {
  Present: "bg-success/15 text-success",
  Late: "bg-warning/15 text-warning",
  "Half day": "bg-warning/15 text-warning",
  Absent: "bg-destructive/15 text-destructive",
  "On leave": "bg-ocean-500/15 text-ocean-600 dark:text-wave-400",
  Holiday: "bg-muted text-muted-foreground",
}
const letter: Record<StaffMark, string> = {
  Present: "P",
  Late: "L",
  "Half day": "H",
  Absent: "A",
  "On leave": "V",
  Holiday: "—",
}

/** One day of one person; a button when it can be corrected. */
function DayCell({
  name,
  date,
  mark,
  onEdit,
}: {
  name: string
  date: string
  mark?: StaffMark
  onEdit?: () => void
}) {
  const title = `${formatDate(date)} · ${mark ?? "Not marked"}`
  const look = cn(
    "mx-auto grid size-5 place-items-center rounded font-semibold",
    mark ? cell[mark] : "text-muted-foreground",
  )
  const text = mark ? letter[mark] : "·"
  return onEdit ? (
    <button
      type="button"
      title={title}
      aria-label={`Correct ${name}, ${title}`}
      className={cn(look, "cursor-pointer hover:ring-2 hover:ring-ocean-500")}
      onClick={onEdit}
    >
      {text}
    </button>
  ) : (
    <span title={title} className={look}>
      {text}
    </span>
  )
}

/** A month's register; HR clicks a day to correct it. */
export function AttendanceRegister({
  rows: register,
  days,
  canEdit,
  ownLocked,
}: {
  rows: MonthRow[]
  /** ISO dates shown, oldest first. */
  days: string[]
  canEdit: boolean
  /** The viewer may not correct their own days (not an admin). */
  ownLocked: boolean
}) {
  const [editing, setEditing] = useState<{ row: MonthRow; date: string }>()
  if (!register.length)
    return <EmptyState title="No one on the register this month" />
  return (
    <>
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap gap-3 border-b p-4 text-xs">
          {canEdit && (
            <span className="w-full text-sm text-muted-foreground">
              Click a day to correct it. Absent and half days reduce a monthly
              salary.
            </span>
          )}
          {(Object.keys(letter) as StaffMark[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "grid size-5 place-items-center rounded font-semibold",
                  cell[k],
                )}
              >
                {letter[k]}
              </span>
              {k}
            </span>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">
                  Person
                </th>
                {days.map((d) => (
                  <th key={d} className="px-0.5 py-2 text-center font-medium">
                    {Number(d.slice(8))}
                  </th>
                ))}
                <th className="px-2 py-2 text-right font-medium">Late</th>
                <th className="px-3 py-2 text-right font-medium">Hours</th>
              </tr>
            </thead>
            <tbody>
              {register.map((e) => (
                <tr key={e.userId} className="border-t">
                  <td className="sticky left-0 z-10 bg-card px-3 py-1.5 font-medium whitespace-nowrap">
                    <Link
                      href={e.href}
                      className="hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {e.name}
                    </Link>
                  </td>
                  {days.map((d) => (
                    <td key={d} className="px-0.5 py-1.5 text-center">
                      <DayCell
                        name={e.name}
                        date={d}
                        mark={e.days[d]}
                        onEdit={
                          canEdit && !(e.isSelf && ownLocked)
                            ? () => setEditing({ row: e, date: d })
                            : undefined
                        }
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {e.late}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    {e.hoursWorked} h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editing && (
        <CorrectDialog
          key={`${editing.row.userId}-${editing.date}`}
          person={editing.row}
          date={editing.date}
          status={editing.row.days[editing.date] ?? "Present"}
          checkIn={editing.row.times[editing.date]?.in}
          checkOut={editing.row.times[editing.date]?.out}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}
