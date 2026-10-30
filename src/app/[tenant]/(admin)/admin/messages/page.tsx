import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { MessagesInbox } from "@/components/communication/messages-inbox"
import { threads } from "@/lib/mock/communication"
import { staff, trainers } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Messages" }

export default function MessagesPage() {
  const contacts = [
    ...staff
      .filter((s) => s.name !== "Ayesha Khan")
      .map((s) => ({ name: s.name, role: s.designation })),
    ...trainers.map((t) => ({ name: t.name, role: "Trainer" })),
  ]
  return (
    <>
      <PageHeader
        title="Messages"
        description="Direct messages with staff, trainers, students and parents."
      />
      <MessagesInbox initial={threads} contacts={contacts} />
    </>
  )
}
