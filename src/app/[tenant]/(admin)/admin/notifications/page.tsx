import type { Metadata } from "next"
import { Suspense } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { NotificationRules } from "@/components/communication/notification-rules"
import { NotificationsCenter } from "@/components/communication/notifications-center"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  myNotifications,
  notificationRules,
} from "@/server/modules/comms/notifications"
import { listTemplates } from "@/server/modules/comms/templates"

export const metadata: Metadata = { title: "Notifications" }

async function Content() {
  const ctx = await getContext()
  const [mine, rules, templates, canEdit] = await Promise.all([
    myNotifications(ctx, { limit: 100 }),
    notificationRules(ctx),
    listTemplates(ctx),
    canDo(ctx, "settings", "full"),
  ])
  return (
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
        <NotificationsCenter initial={mine.items} />
      </TabsContent>
      <TabsContent value="rules">
        <NotificationRules
          initial={rules}
          templates={templates.map((t) => ({ id: t.id, name: t.name }))}
          canEdit={canEdit}
        />
      </TabsContent>
    </Tabs>
  )
}

export default function NotificationsPage() {
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Your alerts, and the automatic notifications the system sends."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
