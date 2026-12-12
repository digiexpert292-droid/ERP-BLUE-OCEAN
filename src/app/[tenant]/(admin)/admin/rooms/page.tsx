import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { RoomsManager } from "@/components/academics/rooms-manager"
import { getContext } from "@/server/context/context"
import { listRooms } from "@/server/modules/academics/rooms"

export const metadata: Metadata = { title: "Rooms" }

async function Rooms() {
  return <RoomsManager initial={await listRooms(await getContext())} />
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Rooms />
    </Suspense>
  )
}
