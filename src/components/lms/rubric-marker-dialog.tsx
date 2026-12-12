"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { rubricMarks, rubricScore, type Rubric } from "@/lib/lms-rules"
import { cn } from "@/lib/utils"

/** Pick one level per criterion; the rubric score is scaled to the assignment's marks. */
export function RubricMarkerDialog({
  rubric,
  studentName,
  maxMarks,
  open,
  onClose,
  onApply,
}: {
  rubric: Rubric
  studentName: string
  maxMarks: number
  open: boolean
  onClose: () => void
  /** The scaled marks and the level picked for each criterion. */
  onApply: (marks: number, picks: Record<string, number>) => void
}) {
  const [picks, setPicks] = useState<Record<string, number>>({})
  const { score, max } = rubricScore(rubric, picks)
  const marks = rubricMarks(rubric, picks, maxMarks)
  const complete = rubric.criteria.every((c) => picks[c.id] !== undefined)

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {rubric.title} · {studentName}
          </DialogTitle>
          <DialogDescription>
            Choose one level for each criterion.
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-3 overflow-y-auto">
          {rubric.criteria.map((c) => (
            <div key={c.id} className="grid gap-1.5">
              <p className="text-sm font-medium">{c.name}</p>
              <div className="flex flex-wrap gap-2">
                {c.levels.map((l, k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={picks[c.id] === k}
                    onClick={() => setPicks((p) => ({ ...p, [c.id]: k }))}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-start text-sm hover:bg-accent/50",
                      picks[c.id] === k &&
                        "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
                    )}
                  >
                    <span className="block font-medium">{l.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {l.points} pts
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <DialogFooter className="items-center">
          <span className="me-auto text-sm text-muted-foreground tabular-nums">
            {score}/{max} points → {marks}/{maxMarks} marks
          </span>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!complete} onClick={() => onApply(marks, picks)}>
            Use these marks
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
