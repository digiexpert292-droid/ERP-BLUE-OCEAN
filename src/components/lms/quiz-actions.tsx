"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, Lock, Pencil, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { DeleteButton } from "@/components/shared/delete-button"
import type { ActionResult } from "@/server/actions/define-action"
import {
  approveQuiz,
  closeQuiz,
  deleteQuiz,
  returnQuiz,
  submitQuizForApproval,
} from "@/server/modules/lms/actions"
import type { QuizDetail } from "@/server/modules/lms/quizzes"

/** Edit, send, approve, return and close one quiz, as the viewer may. */
export function QuizActions({
  quiz: q,
  editHref,
}: {
  quiz: QuizDetail
  editHref: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState("")

  function run(
    action: () => Promise<ActionResult<unknown>>,
    done: string,
    after?: () => void,
  ) {
    startTransition(async () => {
      const result = await action()
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(done)
      after?.()
      router.refresh()
    })
  }

  const pendingApproval = q.status === "Pending approval"
  return (
    <div className="flex flex-wrap gap-2">
      {q.canEdit && (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={editHref} />}
        >
          <Pencil /> Edit
        </Button>
      )}
      {q.canSend && (
        <Button
          disabled={pending}
          onClick={() =>
            run(
              () => submitQuizForApproval({ id: q.id }),
              "Quiz sent to the coordinator for approval",
            )
          }
        >
          <Send /> Send for approval
        </Button>
      )}
      {q.canApprove && pendingApproval && (
        <Button variant="outline" onClick={() => setReturning(true)}>
          <Undo2 /> Return
        </Button>
      )}
      {q.canApprove && (
        <Button
          disabled={pending}
          onClick={() =>
            run(
              () => approveQuiz({ id: q.id }),
              pendingApproval
                ? "Quiz approved and published"
                : "Quiz published",
            )
          }
        >
          <CheckCircle2 /> {pendingApproval ? "Approve" : "Publish"}
        </Button>
      )}
      {q.canClose && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => run(() => closeQuiz({ id: q.id }), "Quiz closed")}
        >
          <Lock /> Close
        </Button>
      )}
      {q.canDelete && (
        <DeleteButton
          what="quiz"
          name={q.title}
          remove={() => deleteQuiz({ id: q.id })}
          after="/admin/quizzes"
        />
      )}

      <Dialog open={returning} onOpenChange={setReturning}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Return to trainer</DialogTitle>
            <DialogDescription>
              {q.title} goes back with your comment so it can be fixed.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What needs to change?"
            aria-label="Reason"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturning(false)}>
              Cancel
            </Button>
            <Button
              disabled={note.trim().length < 5 || pending}
              onClick={() =>
                run(
                  () => returnQuiz({ id: q.id, note }),
                  "Returned to the trainer",
                  () => setReturning(false),
                )
              }
            >
              Return
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
