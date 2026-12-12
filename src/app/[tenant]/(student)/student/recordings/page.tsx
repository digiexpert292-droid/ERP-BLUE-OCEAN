import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { RecordingsList } from "@/components/lms/recordings-list"
import { getContext } from "@/server/context/context"
import { myRecordings } from "@/server/modules/engagement/live"

export const metadata: Metadata = { title: "Recordings" }

async function List() {
  return <RecordingsList items={await myRecordings(await getContext())} />
}

export default function StudentRecordingsPage() {
  return (
    <>
      <PageHeader
        title="Recordings"
        description="Missed a live class? Watch it here."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <List />
      </Suspense>
    </>
  )
}
