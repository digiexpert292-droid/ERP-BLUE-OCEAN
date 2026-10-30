"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, FileQuestion, ClipboardList, Undo2 } from "lucide-react"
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
import { formatDate } from "@/lib/time"

export type ApprovalItem = {
  id: string
  kind: "Quiz" | "Marks"
  title: string
  batch: string
  by: string
  date: string
  detail: string
  href?: string
}

/** Coordinator queue: quizzes before students see them, unit marks before results publish. */
export function ApprovalsQueue({ items: initial }: { items: ApprovalItem[] }) {
  const [items, setItems] = useState(initial)
  const [returning, setReturning] = useState<ApprovalItem | null>(null)
  const [reason, setReason] = useState("")

  function resolve(item: ApprovalItem, approved: boolean) {
    setItems((list) => list.filter((i) => i.id !== item.id))
    toast.success(
      approved
        ? `${item.kind === "Quiz" ? "Quiz" : "Marks"} approved`
        : "Returned to the trainer",
      {
        description: approved
          ? item.kind === "Quiz"
            ? `${item.title} is published to ${item.batch}. (Demo)`
            : `Results for ${item.title} can now be published. (Demo)`
          : reason,
      },
    )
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
                  <Button size="sm" onClick={() => resolve(item, true)}>
                    <CheckCircle2 /> Approve
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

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
              disabled={reason.trim().length < 5}
              onClick={() => {
                resolve(returning!, false)
                setReturning(null)
              }}
            >
              Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
