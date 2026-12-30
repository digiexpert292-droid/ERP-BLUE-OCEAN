"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Lock, LockOpen, Pencil, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AssignmentDialog,
  type AssignmentValues,
} from "@/components/lms/assignment-dialog"
import { DeleteButton } from "@/components/shared/delete-button"
import type { AssignmentStatus, Rubric } from "@/lib/lms-rules"
import {
  deleteAssignment,
  setAssignmentStatus,
} from "@/server/modules/lms/actions"
import type { BatchUnits } from "@/server/modules/lms/assignments"

/** Edit, publish, close and reopen one assignment. */
export function AssignmentActions({
  values,
  status,
  batches,
  rubrics,
  today,
  canDelete,
}: {
  values: AssignmentValues
  status: AssignmentStatus
  batches: BatchUnits[]
  rubrics: Pick<Rubric, "id" | "title">[]
  today: string
  canDelete: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [pending, startTransition] = useTransition()

  function setStatus(next: "Published" | "Closed", done: string) {
    startTransition(async () => {
      const result = await setAssignmentStatus({ id: values.id, status: next })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(done)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status !== "Closed" && (
        <Button variant="outline" onClick={() => setEditing(true)}>
          <Pencil /> Edit
        </Button>
      )}
      {status === "Draft" && (
        <Button
          disabled={pending}
          onClick={() => setStatus("Published", "Assignment published")}
        >
          <Send /> Publish
        </Button>
      )}
      {status === "Published" && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => setStatus("Closed", "Assignment closed")}
        >
          <Lock /> Close
        </Button>
      )}
      {status === "Closed" && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => setStatus("Published", "Assignment reopened")}
        >
          <LockOpen /> Reopen
        </Button>
      )}
      {canDelete && (
        <DeleteButton
          what="assignment"
          name={values.title}
          remove={() => deleteAssignment({ id: values.id })}
          after="/admin/assignments"
        />
      )}
      <AssignmentDialog
        open={editing}
        onOpenChange={setEditing}
        batches={batches}
        rubrics={rubrics}
        today={today}
        initial={values}
      />
    </div>
  )
}
