import type { Metadata } from "next"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { RoomsManager } from "@/components/academics/rooms-manager"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { listRooms } from "@/server/modules/academics/rooms"

export const metadata: Metadata = { title: "Rooms" }

async function Rooms() {
  const ctx = await getContext()
  const [rooms, canEdit] = await Promise.all([
    listRooms(ctx),
    canDo(ctx, "courses", "full"),
  ])
  return <RoomsManager initial={rooms} canEdit={canEdit} />
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Rooms />
    </Suspense>
  )
}
