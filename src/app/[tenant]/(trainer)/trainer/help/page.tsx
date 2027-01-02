import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { MyTickets } from "@/components/communication/tickets"
import { getContext } from "@/server/context/context"
import { listTickets } from "@/server/modules/comms/tickets"

export const metadata: Metadata = { title: "Help" }

async function Content() {
  return <MyTickets initial={await listTickets(await getContext())} />
}

export default function TrainerHelpPage() {
  return (
    <>
      <PageHeader
        title="Help"
        description="Raise a support ticket about rooms, accounts, pay or anything else, and follow the answers."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
