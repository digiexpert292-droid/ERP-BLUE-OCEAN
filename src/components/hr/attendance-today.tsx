"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { LogIn, LogOut, PencilLine } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { OfficeHours } from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import { CorrectDialog } from "@/components/hr/attendance-correct"
import { checkIn, checkOut } from "@/server/modules/hr/actions"
import type { TodayRow, TodayStatus } from "@/server/modules/hr/attendance"

const tone: Record<TodayStatus, StatusTone> = {
  Present: "success",
  Late: "warning",
  "Half day": "warning",
  "On leave": "info",
  Holiday: "info",
  "Not in yet": "neutral",
  Absent: "danger",
}

/** Today's register: people check themselves in and out; HR corrects with a note. */
export function AttendanceToday({
  rows,
  today,
  now,
  canEdit,
  ownLocked,
  office,
}: {
  rows: TodayRow[]
  today: string
  now: string
  canEdit: boolean
  /** The viewer may not correct their own day (not an admin). */
  ownLocked: boolean
  office: OfficeHours
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [editing, setEditing] = useState<TodayRow | null>(null)

  function self(kind: "in" | "out") {
    start(async () => {
      const r = kind === "in" ? await checkIn() : await checkOut()
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(
        kind === "in"
          ? `Checked in at ${r.data.time}`
          : `Checked out at ${r.data.time}`,
      )
      router.refresh()
    })
  }

  return (
    <Card className="gap-0 py-0">
      <div className="border-b p-4">
        <h2 className="font-semibold">
          Today ·{" "}
          {formatDate(today, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h2>
        <p className="text-sm text-muted-foreground">
          Office hours {office.start}–{office.end} · late after{" "}
          {office.graceMinutes} minutes · now {now}
        </p>
      </div>
      {rows.length ? (
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Check-out</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.userId}>
                <TableCell>
                  <PersonCell name={r.name} sub={r.designation} href={r.href} />
                </TableCell>
                <TableCell className="tabular-nums">
                  {r.checkIn ?? "—"}
                  {r.lateBy > office.graceMinutes && (
                    <span className="block text-xs text-warning">
                      {r.lateBy} min late
                    </span>
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {r.checkOut ?? "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} tone={tone[r.status]} />
                  {r.leaveNote && (
                    <span className="block text-xs text-muted-foreground">
                      {r.leaveNote}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {r.isSelf && r.status === "Not in yet" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => self("in")}
                    >
                      <LogIn /> Check in
                    </Button>
                  )}
                  {r.isSelf && r.checkIn && !r.checkOut && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => self("out")}
                    >
                      <LogOut /> Check out
                    </Button>
                  )}
                  {canEdit && !(r.isSelf && ownLocked) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Correct ${r.name}`}
                      onClick={() => setEditing(r)}
                    >
                      <PencilLine />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="p-4">
          <EmptyState
            title="No one on HR yet"
            description="Staff and trainers on a monthly salary appear here once they have a login."
          />
        </div>
      )}

      {editing && (
        <CorrectDialog
          key={editing.userId}
          person={editing}
          date={today}
          status={editing.status === "Not in yet" ? "Present" : editing.status}
          checkIn={editing.checkIn}
          checkOut={editing.checkOut}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  )
}
