import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { AnnouncementsManager } from "@/components/communication/announcements-manager"
import { campusClock } from "@/lib/time"
import { getContext } from "@/server/context/context"
import {
  audienceOptions,
  listAnnouncements,
  mayPostAnnouncements,
} from "@/server/modules/comms/announcements"

export const metadata: Metadata = { title: "Announcements" }

async function Content() {
  const ctx = await getContext()
  const clock = campusClock(new Date())
  const [list, audiences, canPost] = await Promise.all([
    listAnnouncements(ctx),
    audienceOptions(ctx),
    mayPostAnnouncements(ctx),
  ])
  return (
    <>
      {!canPost && (
        <p className="mb-4 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Posting is switched off. Ask the coordinator to turn on “Post
          announcements to their batches”.
        </p>
      )}
      <AnnouncementsManager
        initial={list}
        audiences={audiences}
        me={ctx.viewer?.membershipId ?? ""}
        canPost={canPost}
        batchOnly
        now={`${clock.date}T${clock.time}`}
      />
    </>
  )
}

export default function TrainerAnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Post to your batches and read campus-wide notices."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
