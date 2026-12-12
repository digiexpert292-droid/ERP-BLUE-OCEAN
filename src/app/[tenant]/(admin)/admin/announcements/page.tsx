import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { AnnouncementsManager } from "@/components/communication/announcements-manager"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  audienceOptions,
  listAnnouncements,
  mayPostAnnouncements,
} from "@/server/modules/comms/announcements"

export const metadata: Metadata = { title: "Announcements" }

async function Content() {
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const [list, audiences, canPost, desk] = await Promise.all([
    listAnnouncements(ctx),
    audienceOptions(ctx),
    mayPostAnnouncements(ctx),
    canDo(ctx, "announcements", "full"),
  ])
  return (
    <AnnouncementsManager
      initial={list}
      audiences={audiences}
      me={ctx.viewer?.membershipId ?? ""}
      canPost={canPost}
      canEditAll={desk}
      now={`${clock.date}T${clock.time}`}
    />
  )
}

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Messages to everyone, a role, a course or a batch — pin, schedule and see who has read them."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
