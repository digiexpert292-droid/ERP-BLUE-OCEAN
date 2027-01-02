import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { MessagesInbox } from "@/components/communication/messages-inbox"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { contacts, myThreads } from "@/server/modules/comms/messages"

export const metadata: Metadata = { title: "Messages" }

async function Content() {
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const [threads, people] = await Promise.all([myThreads(ctx), contacts(ctx)])
  return (
    <MessagesInbox
      initial={threads}
      contacts={people}
      now={`${clock.date} ${clock.time}`}
    />
  )
}

export default function TrainerMessagesPage() {
  return (
    <>
      <PageHeader
        title="Messages"
        description="Write to the office, your students and their parents."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
