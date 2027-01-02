"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ClipboardList, Loader2, Lock, Save, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/shared/empty-state"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { gradeFor, type MarksStatus, type UnitGrade } from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { saveMarks, sendMarks } from "@/server/modules/lms/actions"
import type { MarkSheet } from "@/server/modules/lms/marks"

const keyOf = (s: MarkSheet) => `${s.batchId}|${s.unit}`

const statusTone: Record<MarksStatus, StatusTone> = {
  Draft: "neutral",
  "Sent for approval": "warning",
  Approved: "success",
  Returned: "danger",
}

const gradeTone: Record<UnitGrade, StatusTone> = {
  Distinction: "success",
  Merit: "info",
  Pass: "neutral",
  Refer: "danger",
}

/**
 * Unit marks per batch; sending locks the sheet until the coordinator
 * approves or returns it.
 */
export function MarksEntry({
  sets: initial,
  switchedOff,
}: {
  sets: MarkSheet[]
  /** The trainer's "Enter marks" switch is off. */
  switchedOff: boolean
}) {
  const router = useRouter()
  const [saving, startTransition] = useTransition()
  const [sets, setSets] = useState(initial)
  // Open the first sheet that still needs work.
  const [currentKey, setCurrentKey] = useState(() => {
    const first = initial.find((s) => s.canEdit) ?? initial[0]
    return first ? keyOf(first) : ""
  })
  const current = sets.find((s) => keyOf(s) === currentKey)
  if (!current)
    return (
      <EmptyState
        icon={ClipboardList}
        title="No units to mark"
        description="Units of the batches you teach appear here."
      />
    )
  const locked = !current.canEdit
  const missing = current.rows.filter((r) => r.score === null).length
  const invalid = current.rows.some(
    (r) => r.score !== null && (r.score < 0 || r.score > 100),
  )

  function patch(fn: (s: MarkSheet) => MarkSheet) {
    setSets((all) => all.map((s) => (keyOf(s) === currentKey ? fn(s) : s)))
  }

  function submit(send: boolean) {
    const sheet = current!
    startTransition(async () => {
      const input = {
        batchId: sheet.batchId,
        unit: sheet.unit,
        rows: sheet.rows.map((r) => ({
          studentId: r.studentId,
          score: r.score,
          feedback: r.feedback,
        })),
      }
      const result = send
        ? await sendMarks(input)
        : await saveMarks(input).then((r) =>
            r.ok ? { ...r, data: { ...r.data, status: sheet.status } } : r,
          )
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      const { id, status } = result.data
      // The list keeps its own copy, so it takes the new state here too.
      patch((x) => ({
        ...x,
        id,
        status,
        canEdit: !send,
        note: send ? undefined : x.note,
      }))
      if (!send) toast.success("Marks saved as draft")
      else if (status === "Approved") toast.success("Marks approved")
      else
        toast.success("Sent to the coordinator", {
          description: "The sheet is locked until it is approved or returned.",
        })
      router.refresh()
    })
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
            key={keyOf(s)}
            type="button"
            onClick={() => setCurrentKey(keyOf(s))}
            className={cn(
              "grid gap-1 rounded-lg px-3 py-2 text-left hover:bg-muted",
              keyOf(s) === currentKey && "bg-wave-100 dark:bg-wave-400/15",
            )}
          >
            <span className="text-sm font-medium">{s.unit}</span>
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              {s.batch}
              {s.finished && " (finished)"}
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
              {current.batch}
              {current.updated &&
                ` · updated ${formatDate(current.updated, { day: "numeric", month: "short" })}`}
              {current.by && ` by ${current.by}`} · out of 100
            </p>
          </div>
          {!locked && (
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={invalid || saving}
                onClick={() => submit(false)}
              >
                {saving ? <Loader2 className="animate-spin" /> : <Save />} Save
                draft
              </Button>
              <Button
                size="sm"
                disabled={missing > 0 || invalid || saving}
                onClick={() => submit(true)}
              >
                <Send /> Send for approval
              </Button>
            </div>
          )}
        </div>

        {current.status === "Returned" && (
          <p className="flex items-center gap-2 border-b bg-destructive/5 px-4 py-2.5 text-sm text-destructive">
            <Undo2 className="size-4" /> Returned by the coordinator:{" "}
            {current.note}
          </p>
        )}
        {locked && (
          <p className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2.5 text-sm text-muted-foreground">
            <Lock className="size-4" />
            {current.status === "Draft" || current.status === "Returned"
              ? switchedOff
                ? "Entering marks is switched off for your account."
                : "You cannot change these marks."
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
              <PersonCell name={r.name} sub={r.studentNo} />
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
                {r.score !== null && r.score <= 100 && (
                  <StatusBadge
                    status={gradeFor(r.score)}
                    tone={gradeTone[gradeFor(r.score)]}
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
