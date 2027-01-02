"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  CheckCircle2,
  ClipboardList,
  Eye,
  FileQuestion,
  LockOpen,
  Undo2,
} from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import type { UnitGrade } from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import {
  approveMarks,
  approveQuiz,
  returnMarks,
  returnQuiz,
} from "@/server/modules/lms/actions"

const gradeTone: Record<UnitGrade, StatusTone> = {
  Distinction: "success",
  Merit: "info",
  Pass: "neutral",
  Refer: "danger",
}

export type ApprovalItem = {
  id: string
  kind: "Quiz" | "Marks"
  title: string
  batch: string
  by: string
  date: string
  detail: string
  href?: string
  /** Unit marks to review before approving. */
  marks?: { name: string; score: number; grade: UnitGrade; feedback: string }[]
}

/** A unit mark sheet that is final until someone reopens it. */
export type ApprovedMarks = {
  id: string
  unit: string
  batch: string
  by: string
  date: string
}

/** Coordinator queue: quizzes before students see them, unit marks before results publish. */
export function ApprovalsQueue({
  items,
  approved,
}: {
  items: ApprovalItem[]
  /** Approved unit marks, which can be reopened for changes. */
  approved: ApprovedMarks[]
}) {
  return (
    <div className="grid gap-4">
      <WaitingList items={items} />
      <ApprovedList sheets={approved} />
    </div>
  )
}

/** Approved unit marks with a button to open them again for the trainer. */
function ApprovedList({ sheets }: { sheets: ApprovedMarks[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState<ApprovedMarks | null>(null)
  const [note, setNote] = useState("")
  if (!sheets.length) return null

  function reopen() {
    startTransition(async () => {
      const result = await returnMarks({ sheetId: open!.id, note })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Marks reopened", {
        description: "The trainer can change them and send them again.",
      })
      setOpen(null)
      router.refresh()
    })
  }

  return (
    <Card className="gap-0 p-0">
      <div className="border-b p-4">
        <h2 className="font-semibold">Approved unit marks</h2>
        <p className="text-sm text-muted-foreground">
          Locked for the trainer. Reopen a sheet when a mark has to change.
        </p>
      </div>
      <ul className="max-h-96 divide-y overflow-y-auto">
        {sheets.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{s.unit}</p>
              <p className="text-xs text-muted-foreground">
                {s.batch} · from {s.by} ·{" "}
                {formatDate(s.date, { day: "numeric", month: "short" })}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Reopen ${s.batch} ${s.unit}`}
              onClick={() => {
                setOpen(s)
                setNote("")
              }}
            >
              <LockOpen /> Reopen
            </Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reopen these marks?</DialogTitle>
            <DialogDescription>
              {open?.batch} · {open?.unit}. The trainer can change the marks and
              must send them for approval again. Until then they are not in the
              gradebook. Results already published do not change.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What needs to change?"
            aria-label="Reason"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(null)}>
              Cancel
            </Button>
            <Button
              disabled={note.trim().length < 5 || pending}
              onClick={reopen}
            >
              Reopen marks
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function WaitingList({ items }: { items: ApprovalItem[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [returning, setReturning] = useState<ApprovalItem | null>(null)
  const [reason, setReason] = useState("")
  const [reviewing, setReviewing] = useState<ApprovalItem | null>(null)

  function resolve(item: ApprovalItem, approved: boolean) {
    startTransition(async () => {
      const quiz = item.kind === "Quiz"
      const result = quiz
        ? approved
          ? await approveQuiz({ id: item.id })
          : await returnQuiz({ id: item.id, note: reason })
        : approved
          ? await approveMarks({ sheetId: item.id })
          : await returnMarks({ sheetId: item.id, note: reason })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        approved
          ? quiz
            ? "Quiz approved"
            : "Marks approved"
          : "Returned to the trainer",
        {
          description: approved
            ? quiz
              ? `${item.title} is published to ${item.batch}.`
              : `${item.title} marks for ${item.batch} are final.`
            : reason,
        },
      )
      setReturning(null)
      setReviewing(null)
      router.refresh()
    })
  }

  if (!items.length) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Nothing waiting for approval"
        description="New quizzes and unit marks from trainers appear here."
      />
    )
  }

  return (
    <>
      <Card className="gap-0 p-0">
        <ul className="divide-y">
          {items.map((item) => {
            const Icon = item.kind === "Quiz" ? FileQuestion : ClipboardList
            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {item.href ? (
                      <Link href={item.href} className="hover:text-ocean-500">
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {item.kind}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.batch} · {item.detail} · from {item.by},{" "}
                    {formatDate(item.date, { day: "numeric", month: "short" })}
                  </p>
                </div>
                <div className="flex gap-2">
                  {item.marks && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setReviewing(item)}
                    >
                      <Eye /> Review
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReturning(item)
                      setReason("")
                    }}
                  >
                    <Undo2 /> Return
                  </Button>
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => resolve(item, true)}
                  >
                    <CheckCircle2 /> Approve
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{reviewing?.title}</DialogTitle>
            <DialogDescription>
              {reviewing?.batch} · from {reviewing?.by} · out of 100
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-96 divide-y overflow-y-auto text-sm">
            {reviewing?.marks?.map((m, i) => (
              <li key={i} className="grid gap-1 py-2">
                <span className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 font-medium">{m.name}</span>
                  <span className="tabular-nums">{m.score}</span>
                  <StatusBadge status={m.grade} tone={gradeTone[m.grade]} />
                </span>
                {m.feedback && (
                  <span className="text-xs text-muted-foreground">
                    {m.feedback}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReturning(reviewing)
                setReason("")
                setReviewing(null)
              }}
            >
              <Undo2 /> Return
            </Button>
            <Button
              disabled={pending}
              onClick={() => reviewing && resolve(reviewing, true)}
            >
              <CheckCircle2 /> Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!returning} onOpenChange={(o) => !o && setReturning(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Return to trainer</DialogTitle>
            <DialogDescription>
              {returning?.title} goes back with your comment so it can be fixed.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What needs to change?"
            aria-label="Reason"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturning(null)}>
              Cancel
            </Button>
            <Button
              disabled={reason.trim().length < 5 || pending}
              onClick={() => resolve(returning!, false)}
            >
              Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
