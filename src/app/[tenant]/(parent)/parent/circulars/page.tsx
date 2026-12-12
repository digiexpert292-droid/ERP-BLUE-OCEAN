import type { Metadata } from "next"
import { Suspense } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { LatestAnnouncements } from "@/components/communication/latest-announcements"
import { getContext } from "@/server/context/context"
import { listAnnouncements } from "@/server/modules/comms/announcements"

export const metadata: Metadata = { title: "Announcements" }

async function Announcements() {
  const sent = (await listAnnouncements(await getContext())).filter(
    (a) => a.status === "Sent",
  )
  return (
    <Card>
      <CardContent>
        <LatestAnnouncements items={sent} />
      </CardContent>
    </Card>
  )
}

export default function ParentAnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Notices from the institute and your children's trainers. Open one to read it."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Announcements />
      </Suspense>
    </>
  )
}
