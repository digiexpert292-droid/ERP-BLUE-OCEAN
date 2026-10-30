import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationsCenter } from "@/components/communication/notifications-center"
import { notificationFeed } from "@/lib/mock/communication"

export const metadata: Metadata = { title: "Notifications" }

export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Classes, work, results and campus news."
      />
      <NotificationsCenter initial={notificationFeed.trainer} />
    </>
  )
}
