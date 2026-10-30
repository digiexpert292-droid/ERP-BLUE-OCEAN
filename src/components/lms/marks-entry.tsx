"use client"

import { useState } from "react"
import { Lock, Save, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { MarksStatus } from "@/lib/mock/lms"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export type MarksSet = {
  id: string
  batch: string
  unit: string
  status: MarksStatus
  updated: string
  note?: string
  rows: {
    studentId: string
    name: string
    score: number | null
    feedback: string
  }[]
}

const statusTone: Record<MarksStatus, StatusTone> = {
  Draft: "neutral",
  "Sent for approval": "warning",
  Approved: "success",
  Returned: "danger",
}

const grade = (s: number) =>
  s >= 80 ? "Distinction" : s >= 65 ? "Merit" : s >= 50 ? "Pass" : "Refer"
const gradeTone: Record<string, StatusTone> = {
  Distinction: "success",
  Merit: "info",
  Pass: "neutral",
  Refer: "danger",
}

/** Trainer marks per unit; sending locks the sheet until the coordinator approves or returns it. */
export function MarksEntry({
  sets: initial,
  canEdit,
}: {
  sets: MarksSet[]
  canEdit: boolean
}) {
  const [sets, setSets] = useState(initial)
  // Open the first sheet that still needs work (draft or returned).
  const [currentId, setCurrentId] = useState(
    (
      initial.find((s) => s.status === "Draft" || s.status === "Returned") ??
      initial[0]!
    ).id,
  )
  const current = sets.find((s) => s.id === currentId)!
  const locked =
    !canEdit ||
    current.status === "Sent for approval" ||
    current.status === "Approved"
  const missing = current.rows.filter((r) => r.score === null).length
  const invalid = current.rows.some(
    (r) => r.score !== null && (r.score < 0 || r.score > 100),
  )

  function patch(fn: (s: MarksSet) => MarksSet) {
    setSets((all) => all.map((s) => (s.id === currentId ? fn(s) : s)))
  }

  function setScore(studentId: string, value: string) {
    patch((s) => ({
      ...s,
      rows: s.rows.map((r) =>
        r.studentId === studentId
          ? { ...r, score: value === "" ? null : Number(value) }
          : r,
      ),
    }))
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <Card className="h-fit gap-0 p-2">
        <p className="px-2 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Units
        </p>
        {sets.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setCurrentId(s.id)}
            className={cn(
              "grid gap-1 rounded-lg px-3 py-2 text-left hover:bg-muted",
              s.id === currentId && "bg-wave-100 dark:bg-wave-400/15",
            )}
          >
            <span className="text-sm font-medium">{s.unit}</span>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              {s.batch}
              <StatusBadge status={s.status} tone={statusTone[s.status]} />
            </span>
          </button>
        ))}
      </Card>

      <Card className="gap-0 p-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <div className="min-w-0">
            <h2 className="font-semibold">{current.unit}</h2>
            <p className="text-xs text-muted-foreground">
              {current.batch} · updated{" "}
              {formatDate(current.updated, { day: "numeric", month: "short" })}{" "}
              · out of 100
            </p>
          </div>
          {!locked && (
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={invalid}
                onClick={() => {
                  patch((s) => ({
                    ...s,
                    status: s.status === "Returned" ? "Returned" : "Draft",
                  }))
                  toast.success("Marks saved as draft")
                }}
              >
                <Save /> Save draft
              </Button>
              <Button
                size="sm"
                disabled={missing > 0 || invalid}
                onClick={() => {
                  patch((s) => ({
                    ...s,
                    status: "Sent for approval",
                    note: undefined,
                  }))
                  toast.success("Sent to the coordinator", {
                    description:
                      "Students see results once they are approved and published. (Demo)",
                  })
                }}
              >
                <Send /> Send for approval
              </Button>
            </div>
          )}
        </div>

        {current.status === "Returned" && (
          <p className="flex items-center gap-2 border-b bg-destructive/5 px-4 py-2.5 text-sm text-destructive">
            <Undo2 className="size-4" /> Returned by the coordinator:{" "}
            {current.note ?? "please check the Refer grades and add feedback."}
          </p>
        )}
        {locked && (
          <p className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
            <Lock className="size-4" />
            {!canEdit
              ? "Entering marks is switched off for your account."
              : current.status === "Approved"
                ? "Approved by the coordinator. Ask them to reopen it for changes."
                : "Waiting for coordinator approval."}
          </p>
        )}
        {!locked && missing > 0 && (
          <p className="border-b px-4 py-2 text-xs text-muted-foreground">
            {missing} student(s) still need a mark before sending.
          </p>
        )}

        <ul className="divide-y">
          {current.rows.map((r) => (
            <li
              key={r.studentId}
              className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_120px_110px_1.2fr] sm:items-center"
            >
              <PersonCell name={r.name} sub={r.studentId} />
              <Input
                inputMode="numeric"
                aria-label={`Score for ${r.name}`}
                disabled={locked}
                value={r.score ?? ""}
                aria-invalid={r.score !== null && r.score > 100}
                onChange={(e) =>
                  setScore(
                    r.studentId,
                    e.target.value.replace(/\D/g, "").slice(0, 3),
                  )
                }
                className="h-8 w-20 text-right tabular-nums"
              />
              <span>
                {r.score !== null && (
                  <StatusBadge
                    status={grade(r.score)}
                    tone={gradeTone[grade(r.score)]}
                  />
                )}
              </span>
              <Input
                aria-label={`Feedback for ${r.name}`}
                disabled={locked}
                placeholder="Feedback (optional)"
                value={r.feedback}
                onChange={(e) =>
                  patch((s) => ({
                    ...s,
                    rows: s.rows.map((x) =>
                      x.studentId === r.studentId
                        ? { ...x, feedback: e.target.value }
                        : x,
                    ),
                  }))
                }
                className="h-8"
              />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
