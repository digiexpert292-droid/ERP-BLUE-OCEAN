"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { appraisalCriteria } from "@/lib/hr-rules"
import { cn } from "@/lib/utils"
import { saveAppraisal } from "@/server/modules/hr/actions"
import type { AppraisalRow, AppraisalsView } from "@/server/modules/hr/reviews"

const tone = { Due: "warning", Draft: "info", Completed: "success" } as const

function AppraisalDialog({
  row,
  year,
  onClose,
}: {
  row: AppraisalRow
  year: string
  onClose: () => void
}) {
  const router = useRouter()
  const [ratings, setRatings] = useState<number[]>(
    row.ratings.length ? row.ratings : appraisalCriteria.map(() => 0),
  )
  const [comments, setComments] = useState(row.comments)
  const [pending, startSaving] = useTransition()
  const rated = ratings.every((r) => r > 0)

  const save = (complete: boolean) =>
    startSaving(async () => {
      const result = await saveAppraisal({
        userId: row.userId,
        ratings,
        comments,
        complete,
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(complete ? "Appraisal completed" : "Draft saved")
      onClose()
      router.refresh()
    })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Appraisal {year} · {row.name}
          </DialogTitle>
          <DialogDescription>
            Rate each from 1 (poor) to 5 (excellent). Completing makes it final
            for the year.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {appraisalCriteria.map((c, i) => (
            <div
              key={c}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-sm">{c}</span>
              <div role="radiogroup" aria-label={c} className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={ratings[i] === n}
                    onClick={() =>
                      setRatings(ratings.map((r, j) => (j === i ? n : r)))
                    }
                    className={cn(
                      "size-8 rounded-md border text-sm tabular-nums transition-colors",
                      ratings[i] === n
                        ? "border-primary bg-primary text-primary-foreground"
                        : "hover:bg-accent",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Field>
            <FieldLabel htmlFor="ap-comments">Comments</FieldLabel>
            <Textarea
              id="ap-comments"
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Strengths, what to improve, goals for next year"
            />
          </Field>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={pending || !rated}
            onClick={() => save(false)}
          >
            Save draft
          </Button>
          <Button disabled={pending || !rated} onClick={() => save(true)}>
            Complete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** HR overview: this year's appraisal for each person on HR. */
export function AppraisalsCard({
  view,
  canEdit,
}: {
  view: AppraisalsView
  canEdit: boolean
}) {
  const [open, setOpen] = useState<AppraisalRow | null>(null)
  const done = view.rows.filter((r) => r.status === "Completed").length
  return (
    <Card>
      <CardContent>
        <SectionTitle
          title={`Appraisals ${view.year}`}
          description={`${done} of ${view.rows.length} completed · July to June.`}
        />
        {view.rows.length ? (
          <ul className="grid gap-3 text-sm">
            {view.rows.map((r) => (
              <li key={r.userId} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <Link href={r.href} className="font-medium hover:underline">
                    {r.name}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {r.designation}
                    {r.score !== null && ` · score ${r.score} / 5`}
                  </span>
                </span>
                <StatusBadge status={r.status} tone={tone[r.status]} />
                {canEdit && r.status !== "Completed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOpen(r)}
                  >
                    {r.status === "Due" ? "Start" : "Continue"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Staff and trainers with a login appear here.
          </p>
        )}
      </CardContent>
      {open && (
        <AppraisalDialog
          row={open}
          year={view.year}
          onClose={() => setOpen(null)}
        />
      )}
    </Card>
  )
}
