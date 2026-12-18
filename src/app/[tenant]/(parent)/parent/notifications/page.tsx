import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationsCenter } from "@/components/communication/notifications-center"
import { getContext } from "@/server/context/context"
import { myNotifications } from "@/server/modules/comms/notifications"

export const metadata: Metadata = { title: "Notifications" }

async function Content() {
  const mine = await myNotifications(await getContext(), { limit: 100 })
  return <NotificationsCenter initial={mine.items} />
}

export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Attendance, results, fees and institute news about your children."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
