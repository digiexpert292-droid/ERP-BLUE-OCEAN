import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { AnnouncementsManager } from "@/components/communication/announcements-manager"
import { batches, courses } from "@/lib/mock/academics"
import { announcements, readReceipts } from "@/lib/mock/communication"

export const metadata: Metadata = { title: "Announcements" }

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Messages to everyone, a role, a course or a batch — pin, schedule and see who has read them."
      />
      <AnnouncementsManager
        initial={announcements}
        receipts={Object.fromEntries(
          announcements.map((a) => [a.id, readReceipts(a)]),
        )}
        audiences={{
          roles: ["Students", "Trainers", "Staff", "Parents"],
          courses: courses.map((c) => c.name),
          batches: batches.map((b) => b.code),
        }}
        author="Ayesha Khan"
      />
    </>
  )
}
