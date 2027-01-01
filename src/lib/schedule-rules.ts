import { addDays, minutes, overlaps, weekdayIndex } from "@/lib/time"

// Timetable and attendance rules, shared by the screens and the server.
// Times are campus time ("HH:MM", PKT); dates are ISO "YYYY-MM-DD".

export const weekdays = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const
export type Weekday = (typeof weekdays)[number]

export function weekdayFor(date: string): Weekday {
  return weekdays[weekdayIndex(date)]!
}

/** A class must end after it starts, on the same day. */
export function timesInOrder(start: string, end: string): boolean {
  return minutes(end) > minutes(start)
}

/** One weekly class, as the clash check needs it. */
export type SlotLike = {
  /** Missing for a slot that is not saved yet. */
  id?: string
  batchId: string
  day: Weekday
  start: string
  end: string
  roomId: string | null
  roomName: string
  /** Online rooms host many meetings at once, so they never clash. */
  roomOnline: boolean
  trainerIds: string[]
  /** Their names, in the same order, to say who is busy. */
  trainers?: string[]
  /** How the clashing class is described, e.g. "C1 · Mon 09:00–11:00". */
  label: string
}

export type Clash = { kind: "Batch" | "Room" | "Trainer"; detail: string }

/** Plan rule: no two classes for the same batch, physical room or trainer at the same time. */
export function findClashes(
  candidate: SlotLike,
  existing: SlotLike[],
): Clash[] {
  const clashes: Clash[] = []
  for (const s of existing) {
    if (
      (candidate.id && s.id === candidate.id) ||
      s.day !== candidate.day ||
      !overlaps(candidate.start, candidate.end, s.start, s.end)
    )
      continue
    // The same batch says it all; its room and trainer are the same anyway.
    if (s.batchId === candidate.batchId) {
      clashes.push({
        kind: "Batch",
        detail: `Time not available: this batch already has a class (${s.label})`,
      })
      continue
    }
    if (
      candidate.roomId &&
      s.roomId === candidate.roomId &&
      !candidate.roomOnline
    )
      clashes.push({
        kind: "Room",
        detail: `Room not available: ${s.roomName} is in use (${s.label})`,
      })
    const busy = s.trainerIds.flatMap((t, i) =>
      candidate.trainerIds.includes(t)
        ? [s.trainers?.[i] ?? "the trainer"]
        : [],
    )
    if (busy.length)
      clashes.push({
        kind: "Trainer",
        detail: `Trainer not available: ${busy.join(", ")} is teaching (${s.label})`,
      })
  }
  return clashes
}

/** The dates a weekly class meets between two dates (inclusive), holidays skipped. */
export function sessionDates(input: {
  from: string
  until: string
  day: Weekday
  holidays: ReadonlySet<string>
}): string[] {
  const dates: string[] = []
  const shift = (weekdays.indexOf(input.day) - weekdayIndex(input.from) + 7) % 7
  for (let d = addDays(input.from, shift); d <= input.until; d = addDays(d, 7))
    if (!input.holidays.has(d)) dates.push(d)
  return dates
}

export type Mark = "Present" | "Late" | "Absent" | "Excused"

/**
 * Attendance % = (present + late) ÷ (present + late + absent), rounded.
 * Excused and unmarked classes are left out; null when nothing counts.
 */
export function attendanceRate(marks: (Mark | null)[]): number | null {
  let attended = 0
  let counted = 0
  for (const m of marks) {
    if (!m || m === "Excused") continue
    counted++
    if (m !== "Absent") attended++
  }
  return counted ? Math.round((attended / counted) * 100) : null
}
