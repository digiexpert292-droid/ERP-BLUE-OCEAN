"use client"

import { useState, useTransition } from "react"
import { Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { sendInvite } from "@/server/modules/access/actions"
import type { InviteSent } from "@/server/modules/access/invites"

/** Makes a fresh invite link for a login that has not been used yet. */
export function InviteLinkButton({ userId }: { userId: string }) {
  const [invite, setInvite] = useState<InviteSent | null>(null)
  const [pending, start] = useTransition()

  const make = () =>
    start(async () => {
      const result = await sendInvite({ userId })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setInvite(result.data)
    })

  return (
    <>
      <Button variant="outline" disabled={pending} onClick={make}>
        <Send /> Invite link
      </Button>
      <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />
    </>
  )
}
