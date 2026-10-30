import { batchById, batches, roomById } from "@/lib/mock/academics"
import { overlaps } from "@/lib/time"

// Weekly timetable (plan module 4). Times are campus time (PKT).

export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const
export type Weekday = (typeof weekdays)[number]

export type Slot = {
  id: string
  batchId: string
  day: Weekday
  start: string
  end: string
  roomId: string
  /** Room name, kept for display. */
  room: string
  trainerIds: string[]
}

const pattern: Record<string, [number[], string, string]> = {
  "hnc-com-c1": [[0, 2], "09:00", "11:00"],
  "hnc-com-c2": [[5], "10:00", "14:00"],
  "hnd-com-d1": [[1, 3], "14:00", "16:00"],
  "hnd-bus-b2": [[0, 2, 4], "10:30", "12:30"],
  "hnc-bus-b1": [[1, 4], "16:00", "18:00"],
  "btec-hea-h1": [[0, 1, 3], "11:00", "13:00"],
  "btec-tra-t1": [[2, 4], "17:00", "19:00"],
  "hnc-eng-e1": [[0, 2], "15:30", "17:30"],
  "l7-mgt-m1": [[3, 5], "14:00", "16:00"],
}

export const slots: Slot[] = batches.flatMap((b) => {
  const p = pattern[b.id]
  if (!p) return []
  const [days, start, end] = p
  return days.map((d) => ({
    id: `${b.id}-${weekdays[d]}`,
    batchId: b.id,
    day: weekdays[d]!,
    start,
    end,
    roomId: b.roomId,
    room: roomById(b.roomId).name,
    trainerIds: b.trainerIds,
  }))
})

export const slotsForBatch = (batchId: string) =>
  slots.filter((s) => s.batchId === batchId)

export type ClashCandidate = {
  id?: string
  batchId: string
  day: Weekday
  start: string
  end: string
  roomId: string
  trainerIds: string[]
}

export type Clash = {
  kind: "Batch" | "Room" | "Trainer"
  slot: Slot
  detail: string
}

/** Plan rule: no two classes for the same trainer, room or batch at the same time. */
export function findClashes(
  c: ClashCandidate,
  existing: Slot[] = slots,
): Clash[] {
  const clashes: Clash[] = []
  for (const s of existing) {
    if (
      s.id === c.id ||
      s.day !== c.day ||
      !overlaps(c.start, c.end, s.start, s.end)
    )
      continue
    const label = `${batchById(s.batchId).code} · ${s.day} ${s.start}–${s.end}`
    if (s.batchId === c.batchId)
      clashes.push({
        kind: "Batch",
        slot: s,
        detail: `Batch already has a class: ${label}`,
      })
    // Online rooms host many meetings; only physical rooms can double-book.
    if (s.roomId === c.roomId && roomById(c.roomId).type === "Physical")
      clashes.push({
        kind: "Room",
        slot: s,
        detail: `${s.room} is booked: ${label}`,
      })
    const shared = s.trainerIds.filter((t) => c.trainerIds.includes(t))
    if (shared.length)
      clashes.push({
        kind: "Trainer",
        slot: s,
        detail: `Trainer is teaching: ${label}`,
      })
  }
  return clashes
}
