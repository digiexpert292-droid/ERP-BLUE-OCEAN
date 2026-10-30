import type { Metadata } from "next"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { MessagesInbox } from "@/components/communication/messages-inbox"
import { MyTickets } from "@/components/communication/tickets"
import { batchById } from "@/lib/mock/academics"
import { tickets, type Thread } from "@/lib/mock/communication"
import { CURRENT_STUDENT_ID, studentById, trainerById } from "@/lib/mock/people"
import { TODAY, addDays } from "@/lib/time"

export const metadata: Metadata = { title: "Help" }

export default function StudentHelpPage() {
  const me = studentById(CURRENT_STUDENT_ID)!
  const trainers = batchById(me.batchId).trainerIds.map((t) => trainerById(t)!)
  const myThreads: Thread[] = [
    {
      id: "st-th-1",
      with: trainers[0]!.name,
      withRole: "Trainer",
      subject: "Database Design question",
      unread: 1,
      messages: [
        {
          from: "me",
          body: "Sir, should the ERD include the attendance table too?",
          at: `${addDays(TODAY, -1)} 20:10`,
        },
        {
          from: trainers[0]!.name,
          body: "Yes — include it and show the link to students and sessions.",
          at: `${TODAY} 08:05`,
        },
      ],
    },
  ]

  return (
    <>
      <PageHeader
        title="Help"
        description="Raise a support ticket or message your trainer and the front desk."
      />
      <Tabs defaultValue="tickets">
        <TabsList className="mb-4">
          <TabsTrigger value="tickets" className="px-3">
            Support tickets
          </TabsTrigger>
          <TabsTrigger value="messages" className="px-3">
            Messages
          </TabsTrigger>
        </TabsList>
        <TabsContent value="tickets">
          <MyTickets
            initial={tickets.filter((t) => t.raisedBy === me.name)}
            me={me.name}
            role="Student"
          />
        </TabsContent>
        <TabsContent value="messages">
          <MessagesInbox
            initial={myThreads}
            contacts={[
              ...trainers.map((t) => ({ name: t.name, role: "Trainer" })),
              { name: "Mehwish Akram", role: "Front desk" },
              { name: "Imran Butt", role: "Accounts" },
            ]}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
