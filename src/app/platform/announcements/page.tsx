import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AnnouncementsManager } from "@/components/platform/announcements-manager"
import { releaseNotes } from "@/lib/mock/platform"

export const metadata: Metadata = { title: "Announcements" }

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Release notes, maintenance windows and notices for institute admins."
      />
      <AnnouncementsManager notes={releaseNotes} />
    </>
  )
}
