import type { Metadata } from "next"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationRules } from "@/components/communication/notification-rules"
import { NotificationsCenter } from "@/components/communication/notifications-center"
import { notificationFeed, notificationRules } from "@/lib/mock/communication"

export const metadata: Metadata = { title: "Notifications" }

export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Your alerts, and the automatic notifications the system sends."
      />
      <Tabs defaultValue="feed">
        <TabsList className="mb-4">
          <TabsTrigger value="feed" className="px-3">
            My notifications
          </TabsTrigger>
          <TabsTrigger value="rules" className="px-3">
            Automatic notifications
          </TabsTrigger>
        </TabsList>
        <TabsContent value="feed">
          <NotificationsCenter initial={notificationFeed.admin} />
        </TabsContent>
        <TabsContent value="rules">
          <NotificationRules initial={notificationRules} />
        </TabsContent>
      </Tabs>
    </>
  )
}
