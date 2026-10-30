import type { Metadata } from "next"
import { RoomsManager } from "@/components/academics/rooms-manager"
import { batches, rooms } from "@/lib/mock/academics"

export const metadata: Metadata = { title: "Rooms" }

export default function RoomsPage() {
  return (
    <RoomsManager
      initial={rooms.map((r) => ({
        ...r,
        batches: batches.filter((b) => b.roomId === r.id).map((b) => b.code),
      }))}
    />
  )
}
