"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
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
import type { ActionResult } from "@/server/actions/define-action"

/**
 * Delete with a confirmation step. The server refuses when other records
 * still depend on this one, and the reason is shown as the error.
 */
export function DeleteButton({
  what,
  name,
  remove,
  after,
  size = "default",
  label = "Delete",
  note = "This can't be undone. Records that are already in use can't be deleted.",
  disabled = false,
}: {
  /** Kind of record, e.g. "course". */
  what: string
  /** The record's name, shown in the question. */
  name: string
  remove: () => Promise<ActionResult<unknown>>
  /** Where to go once deleted; stays on the page (refreshed) when left out. */
  after?: string
  /** "icon" shows only the bin, for a table row. */
  size?: "default" | "sm" | "icon"
  label?: string
  /** What the person should know before confirming. */
  note?: string
  disabled?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()

  const confirm = () =>
    start(async () => {
      const result = await remove()
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`${what[0]!.toUpperCase()}${what.slice(1)} deleted`)
      setOpen(false)
      if (after) router.push(after)
      else router.refresh()
    })

  return (
    <>
      {size === "icon" ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${label} ${name}`}
          disabled={disabled}
          className="text-destructive hover:text-destructive"
          onClick={() => setOpen(true)}
        >
          <Trash2 />
        </Button>
      ) : (
        <Button
          variant="outline"
          size={size}
          disabled={disabled}
          className="text-destructive hover:text-destructive"
          onClick={() => setOpen(true)}
        >
          <Trash2 /> {label}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this {what}?</DialogTitle>
            <DialogDescription>
              {name} will be removed. {note}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={pending} onClick={confirm}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
