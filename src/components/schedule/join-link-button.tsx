"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { saveJoinLink } from "@/server/modules/schedule/actions"

/** Adds, changes or removes the meeting link of one class. */
export function JoinLinkButton({
  sessionId,
  joinUrl,
  size = "default",
}: {
  sessionId: string
  joinUrl: string | null
  size?: "default" | "sm"
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState("")
  const [later, setLater] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  const start = () => {
    setUrl(joinUrl ?? "")
    setLater(false)
    setError(null)
    setOpen(true)
  }

  const save = () =>
    startSaving(async () => {
      setError(null)
      const result = await saveJoinLink({ sessionId, joinUrl: url, later })
      if (!result.ok) {
        setError(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      const n = result.data.classes
      toast.success(url.trim() ? "Class link saved" : "Class link removed", {
        description: n > 1 ? `Used for ${n} classes.` : undefined,
      })
      setOpen(false)
      router.refresh()
    })

  return (
    <>
      <Button variant="outline" size={size} onClick={start}>
        <Link2 /> {joinUrl ? "Change link" : "Add link"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Online class link</DialogTitle>
            <DialogDescription>
              Students of this batch join the class with this link.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="join-link">Meeting link</FieldLabel>
              <Input
                id="join-link"
                type="url"
                value={url}
                aria-invalid={!!error}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
              />
              <FieldDescription>
                Google Meet, Zoom, Teams or any other meeting link. Leave empty
                to remove it.
              </FieldDescription>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="join-later"
                checked={later}
                onCheckedChange={(v) => setLater(v === true)}
              />
              <FieldLabel htmlFor="join-later" className="font-normal">
                Also use it for later classes of this weekly slot
              </FieldLabel>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving || (!url.trim() && !joinUrl)}
              onClick={save}
            >
              {saving ? "Saving…" : "Save link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
