import type { Metadata } from "next"
import { Suspense } from "react"
import { AlertTriangle, CheckCircle2, Inbox, UserX } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import {
  MyTickets,
  NewTicket,
  TicketsTable,
} from "@/components/communication/tickets"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listTickets } from "@/server/modules/comms/tickets"

export const metadata: Metadata = { title: "Support tickets" }

async function Content() {
  const ctx = await getContext()
  const tickets = await listTickets(ctx)
  // Staff off the desk raise and follow only their own.
  if (!(await canDo(ctx, "students", "full")))
    return <MyTickets initial={tickets} />
  const open = tickets.filter((t) => t.status !== "Resolved")
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open tickets"
          value={String(open.length)}
          icon={Inbox}
          tone="ocean"
        />
        <StatCard
          label="High priority"
          value={String(open.filter((t) => t.priority === "High").length)}
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          label="Unassigned"
          value={String(open.filter((t) => !t.assignee).length)}
          icon={UserX}
          tone="warning"
        />
        <StatCard
          label="Resolved"
          value={String(tickets.length - open.length)}
          icon={CheckCircle2}
          tone="success"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="grid gap-3 p-4">
          <div className="flex justify-end">
            <NewTicket />
          </div>
          <TicketsTable data={tickets} />
        </CardContent>
      </Card>
    </>
  )
}

export default function TicketsPage() {
  return (
    <>
      <PageHeader
        title="Support tickets"
        description="Help requests from students, trainers, parents and staff."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
