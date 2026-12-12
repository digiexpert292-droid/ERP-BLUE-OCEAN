import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { LifeBuoy, Tag, UserRound } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { TicketThread, ticketTone } from "@/components/communication/tickets"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { ticketAssignees, ticketDetail } from "@/server/modules/comms/tickets"

export const metadata: Metadata = { title: "Ticket" }

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext()
  const { id } = await params
  const [t, assignees, desk] = await Promise.all([
    ticketDetail(ctx, decodeURIComponent(id)),
    ticketAssignees(ctx),
    canDo(ctx, "students", "full"),
  ])
  if (!t) notFound()
  return (
    <>
      <ProfileHeader
        backHref="/admin/tickets"
        backLabel="Support tickets"
        icon={LifeBuoy}
        title={t.subject}
        subtitle={t.id}
        badges={<StatusBadge status={t.status} tone={ticketTone[t.status]} />}
        meta={[
          { icon: UserRound, label: `${t.raisedBy} · ${t.raisedByRole}` },
          { icon: Tag, label: t.category },
        ]}
      />
      <TicketThread
        key={`${t.id}-${t.updated}`}
        ticket={t}
        staffView={desk}
        assignees={assignees}
      />
    </>
  )
}

export default function TicketPage({
  params,
}: PageProps<"/[tenant]/admin/tickets/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
