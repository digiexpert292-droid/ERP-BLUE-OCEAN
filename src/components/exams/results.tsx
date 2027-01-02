"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, Megaphone, RotateCcw, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { resultTone } from "@/components/exams/exam-ui"
import { sittingName, type ResultStatus } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import type { SheetCard } from "@/server/modules/exams/results"
import {
  approveResults,
  publishResults,
  returnResults,
} from "@/server/modules/exams/actions"

const views = [
  "Pending approval",
  "Approved",
  "Draft",
  "Returned",
  "Published",
] as const

export function ResultSheetsList({
  sheets,
  base = "/admin/exams",
}: {
  sheets: SheetCard[]
  /** The portal's exam pages. */
  base?: string
}) {
  // Opens on the first group that has something in it.
  const [view, setView] = useState<(typeof views)[number]>(
    views.find((v) => sheets.some((s) => s.status === v)) ?? "Pending approval",
  )
  const shown = sheets.filter((s) => s.status === view)
  return (
    <Card className="gap-0 py-0">
      <div className="overflow-x-auto border-b p-4">
        <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
          <TabsList>
            {views.map((v) => (
              <TabsTrigger key={v} value={v}>
                {v} ({sheets.filter((s) => s.status === v).length})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((s) => (
            <li key={s.id}>
              <Link
                href={`${base}/results/${s.id}`}
                className="grid gap-2 p-4 hover:bg-accent/40 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {s.batch} · Unit {s.unitNo}: {sittingName(s)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.students} students · average {s.average}% · pass rate{" "}
                    {s.passRate}% · by {s.submittedBy}{" "}
                    {s.updated ? ` · ${formatDate(s.updated)}` : ""}
                  </p>
                </div>
                <StatusBadge status={s.status} tone={resultTone[s.status]} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4">
          <EmptyState
            title="Nothing here"
            description="Result sheets move here as trainers send them and the coordinator decides."
          />
        </div>
      )}
    </Card>
  )
}

/**
 * Coordinator actions on one result sheet: approve, return with a note,
 * publish, take a published one back to correct it, and plan a resit.
 */
export function SheetActions({
  id,
  status,
  canReview,
  canPublish,
  students,
  resit,
}: {
  id: string
  status: ResultStatus
  canReview: boolean
  canPublish: boolean
  students: number
  /** Who can sit the unit again, and where that is planned. */
  resit?: { students: number; href: string }
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [returning, setReturning] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const published = status === "Published"
  const [note, setNote] = useState("")

  function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string,
  ) {
    start(async () => {
      const r = await action()
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(done)
      setReturning(false)
      setPublishing(false)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} tone={resultTone[status]} />
      {canReview &&
        (published ||
          status === "Pending approval" ||
          status === "Approved") && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setReturning(true)}
          >
            <Undo2 /> {published ? "Take back & correct" : "Return"}
          </Button>
        )}
      {resit && (
        <Button
          nativeButton={false}
          render={<Link href={resit.href} />}
          title={`${resit.students} did not pass`}
        >
          <RotateCcw /> Schedule resit ({resit.students})
        </Button>
      )}
      {canReview && status === "Pending approval" && (
        <>
          <Button
            disabled={busy}
            onClick={() =>
              run(
                () => approveResults({ sheetId: id }),
                "Results approved — publish when ready.",
              )
            }
          >
            <CheckCircle2 /> Approve
          </Button>
        </>
      )}
      {canPublish && status === "Approved" && (
        <Button disabled={busy} onClick={() => setPublishing(true)}>
          <Megaphone /> Publish to students
        </Button>
      )}
      <Dialog open={publishing} onOpenChange={setPublishing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish these results?</DialogTitle>
            <DialogDescription>
              {students} student{students === 1 ? "" : "s"} and their parents
              see them straight away and are told.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishing(false)}>
              Not yet
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                run(
                  () => publishResults({ sheetId: id }),
                  "Results published to students.",
                )
              }
            >
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={returning} onOpenChange={setReturning}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {published ? "Take these results back?" : "Return for changes"}
            </DialogTitle>
            <DialogDescription>
              {published
                ? "Students stop seeing them until the marks are corrected, approved and published again. Certificates already issued stay as they are."
                : "The trainer can edit the marks again and re-send."}
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="return-note">What needs fixing?</FieldLabel>
            <Textarea
              id="return-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturning(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy || note.trim().length < 5}
              onClick={() =>
                run(
                  () => returnResults({ sheetId: id, note }),
                  published ? "Results taken back" : "Returned for changes",
                )
              }
            >
              {published ? "Take back" : "Return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
