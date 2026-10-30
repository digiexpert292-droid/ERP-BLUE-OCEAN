import { batches, courseById, roomById, rooms } from "@/lib/mock/academics"
import { trainers } from "@/lib/mock/people"
import type { BatchInfo } from "@/components/schedule/timetable-grid"

// Serializable lookups passed from server pages to the client timetable.

export const batchInfos: BatchInfo[] = batches.map((b) => ({
  id: b.id,
  code: b.code,
  course: courseById(b.courseId).name,
  roomId: b.roomId,
  trainerIds: b.trainerIds,
  online: roomById(b.roomId).type === "Online" || b.mode === "Blended",
}))

export const trainerOptions = trainers.map((t) => ({
  value: t.id,
  label: t.name,
}))
export const roomOptions = rooms.map((r) => ({ value: r.id, label: r.name }))
