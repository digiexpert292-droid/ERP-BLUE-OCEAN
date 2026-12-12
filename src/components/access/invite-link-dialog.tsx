"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"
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
import { Input } from "@/components/ui/input"
import type { InviteSent } from "@/server/modules/access/invites"

/** Shows a fresh invite link so the office can copy and share it. */
export function InviteLinkDialog({
  invite,
  onClose,
}: {
  invite: InviteSent | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!invite) return
    try {
      await navigator.clipboard.writeText(invite.url)
      setCopied(true)
      toast.success("Invite link copied")
    } catch {
      toast.error("Could not copy. Select the link and copy it.")
    }
  }

  return (
    <Dialog
      open={invite !== null}
      onOpenChange={(o) => {
        if (!o) {
          setCopied(false)
          onClose()
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite link for {invite?.name}</DialogTitle>
          <DialogDescription>
            {invite?.emailed
              ? "We emailed this link. You can also share it yourself."
              : "Email is not set up yet, so share this link yourself (for example on WhatsApp)."}{" "}
            It works once and expires in 7 days. A new link replaces this one.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            readOnly
            value={invite?.url ?? ""}
            aria-label="Invite link"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button variant="outline" onClick={copy}>
            {copied ? <Check /> : <Copy />} Copy
          </Button>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
