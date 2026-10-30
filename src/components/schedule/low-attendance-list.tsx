"use client"

import { useState } from "react"
import { BellRing, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PersonCell } from "@/components/shared/person-cell"

export type LowAttendanceRow = {
  id: string
  name: string
  batch: string
  rate: number
  guardian: string
}

/** Students under the warning limit, with alerts to the student, guardian and coordinator. */
export function LowAttendanceList({
  rows,
  limit,
}: {
  rows: LowAttendanceRow[]
  limit: number
}) {
  const [sent, setSent] = useState<string[]>([])

  function alert(ids: string[]) {
    setSent((s) => [...new Set([...s, ...ids])])
    toast.success(
      `${ids.length} attendance alert${ids.length > 1 ? "s" : ""} sent`,
      {
        description:
          "Student, guardian and coordinator notified by portal and email. (Demo)",
      },
    )
  }

  const pending = rows.filter((r) => !sent.includes(r.id)).map((r) => r.id)

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {rows.length} student{rows.length === 1 ? "" : "s"} below {limit}%
        </p>
        <Button
          size="sm"
          variant="outline"
          disabled={!pending.length}
          onClick={() => alert(pending)}
        >
          <BellRing /> Alert all
        </Button>
      </div>
      <ul className="divide-y rounded-xl border">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <PersonCell
                name={r.name}
                sub={`${r.batch} · guardian ${r.guardian}`}
                href={`/admin/students/${r.id}`}
              />
            </div>
            <span className="text-sm font-semibold text-destructive tabular-nums">
              {r.rate}%
            </span>
            {sent.includes(r.id) ? (
              <span className="inline-flex w-20 items-center justify-end gap-1 text-xs font-medium text-success">
                <CheckCircle2 className="size-3.5" /> Sent
              </span>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="w-20"
                onClick={() => alert([r.id])}
              >
                Alert
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
