"use client"

import { useState } from "react"
import { Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { Rsvp } from "@/lib/mock/communication"

/** RSVP list; on or after the event day the organiser ticks who attended. */
export function EventAttendance({
  rsvps,
  canMark,
}: {
  rsvps: Rsvp[]
  canMark: boolean
}) {
  const [rows, setRows] = useState(rsvps)
  const [filter, setFilter] = useState("all")
  const [dirty, setDirty] = useState(false)
  const shown = rows.filter((r) => filter === "all" || r.answer === filter)
  const count = (a: Rsvp["answer"]) => rows.filter((r) => r.answer === a).length

  return (
    <Card className="gap-0 p-0">
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as string)}>
          <TabsList>
            <TabsTrigger value="all" className="px-3">
              All ({rows.length})
            </TabsTrigger>
            <TabsTrigger value="Going" className="px-3">
              Going ({count("Going")})
            </TabsTrigger>
            <TabsTrigger value="Maybe" className="px-3">
              Maybe ({count("Maybe")})
            </TabsTrigger>
            <TabsTrigger value="Not going" className="px-3">
              Not going ({count("Not going")})
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {canMark && (
          <Button
            size="sm"
            className="ml-auto"
            disabled={!dirty}
            onClick={() => {
              setDirty(false)
              toast.success(
                `Attendance saved: ${rows.filter((r) => r.attended).length} attended`,
              )
            }}
          >
            <Save /> Save attendance
          </Button>
        )}
      </div>
      <ul className="divide-y">
        {shown.map((r) => (
          <li key={r.personId} className="flex items-center gap-3 px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <PersonCell name={r.name} sub={r.sub} />
            </div>
            <StatusBadge
              status={r.answer}
              tone={
                r.answer === "Going"
                  ? "success"
                  : r.answer === "Maybe"
                    ? "warning"
                    : "neutral"
              }
            />
            {canMark && (
              <label className="flex w-24 items-center justify-end gap-2 text-xs">
                <Checkbox
                  checked={!!r.attended}
                  onCheckedChange={(on) => {
                    setRows((all) =>
                      all.map((x) =>
                        x.personId === r.personId
                          ? { ...x, attended: !!on }
                          : x,
                      ),
                    )
                    setDirty(true)
                  }}
                  aria-label={`${r.name} attended`}
                />
                Attended
              </label>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
