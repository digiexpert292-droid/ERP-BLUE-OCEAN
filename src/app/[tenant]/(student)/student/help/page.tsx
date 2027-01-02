import type { Metadata } from "next"
import { Suspense } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { MessagesInbox } from "@/components/communication/messages-inbox"
import { MyTickets } from "@/components/communication/tickets"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { contacts, myThreads } from "@/server/modules/comms/messages"
import { listTickets } from "@/server/modules/comms/tickets"

export const metadata: Metadata = { title: "Help" }

type Props = PageProps<"/[tenant]/student/help">

async function Content({ searchParams }: Props) {
  const { tab } = await searchParams
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const [tickets, threads, people] = await Promise.all([
    listTickets(ctx),
    myThreads(ctx),
    contacts(ctx),
  ])
  return (
    <Tabs defaultValue={tab === "messages" ? "messages" : "tickets"}>
      <TabsList className="mb-4">
        <TabsTrigger value="tickets" className="px-3">
          Support tickets
        </TabsTrigger>
        <TabsTrigger value="messages" className="px-3">
          Messages
        </TabsTrigger>
      </TabsList>
      <TabsContent value="tickets">
        <MyTickets initial={tickets} />
      </TabsContent>
      <TabsContent value="messages">
        <MessagesInbox
          initial={threads}
          contacts={people}
          now={`${clock.date} ${clock.time}`}
        />
      </TabsContent>
    </Tabs>
  )
}

export default function StudentHelpPage(props: Props) {
  return (
    <>
      <PageHeader
        title="Help"
        description="Raise a support ticket or message your trainer and the front desk."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content {...props} />
      </Suspense>
    </>
  )
}
