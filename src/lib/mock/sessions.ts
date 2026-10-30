import { batchById, batches, courseById, roomById } from "@/lib/mock/academics"
import { studentsInBatch, trainerById } from "@/lib/mock/people"
import { slots, weekdays } from "@/lib/mock/schedule"
import { TODAY, addDays, minutes, weekdayIndex } from "@/lib/time"

// Class sessions (plan module 5) for four weeks around the mock "today".

export type SessionStatus = "Scheduled" | "Live" | "Completed" | "Cancelled"

export type ClassSession = {
  id: string
  batchId: string
  date: string
  start: string
  end: string
  topic: string
  status: SessionStatus
  roomId: string
  trainerId?: string
  joinUrl?: string
  recordingUrl?: string
  notes?: string
  cancelReason?: string
  rescheduledFrom?: string
}

/** Campus clock for the mock day (PKT). */
export const NOW_TIME = "11:15"
const RANGE_START = "2026-10-12"
const RANGE_DAYS = 27

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

function statusFor(date: string, start: string, end: string): SessionStatus {
  if (date < TODAY) return "Completed"
  if (date > TODAY) return "Scheduled"
  const now = minutes(NOW_TIME)
  if (minutes(end) <= now) return "Completed"
  return minutes(start) <= now ? "Live" : "Scheduled"
}

function build(): ClassSession[] {
  const list: ClassSession[] = []
  const counter: Record<string, number> = {}
  for (let i = 0; i < RANGE_DAYS; i++) {
    const date = addDays(RANGE_START, i)
    const day = weekdays[weekdayIndex(date)]
    if (!day) continue // Sunday
    for (const slot of slots.filter((s) => s.day === day)) {
      const batch = batchById(slot.batchId)
      if (Date.parse(date) < Date.parse(batch.start)) continue
      const course = courseById(batch.courseId)
      const n = (counter[batch.id] = (counter[batch.id] ?? 0) + 1)
      const online =
        roomById(batch.roomId).type === "Online" || batch.mode === "Blended"
      const status = statusFor(date, slot.start, slot.end)
      const id = `${batch.id}-${date.replaceAll("-", "")}`
      list.push({
        id,
        batchId: batch.id,
        date,
        start: slot.start,
        end: slot.end,
        topic: `${course.units[Math.floor((n - 1) / 3) % course.units.length]} · part ${((n - 1) % 3) + 1}`,
        status,
        roomId: batch.roomId,
        trainerId: batch.trainerIds[0],
        joinUrl: online
          ? `https://zoom.us/j/8${String(hash(id)).padStart(9, "0").slice(0, 9)}`
          : undefined,
        recordingUrl:
          online && status === "Completed"
            ? `https://drive.example/recordings/${id}`
            : undefined,
        notes:
          status === "Completed" && n % 2 === 0
            ? "Covered the key ideas; homework set for next class."
            : undefined,
      })
    }
  }
  // A cancelled and a rescheduled class, so those states appear in the UI.
  const cancelled = list.find((s) => s.id === "hnc-bus-b1-20261020")
  if (cancelled)
    Object.assign(cancelled, {
      status: "Cancelled",
      cancelReason: "Trainer unwell; class moved to the next session.",
      recordingUrl: undefined,
      notes: undefined,
    })
  const moved = list.find((s) => s.id === "btec-tra-t1-20261030")
  if (moved)
    Object.assign(moved, {
      rescheduledFrom: "2026-10-30 17:00",
      date: "2026-10-31",
      start: "10:00",
      end: "12:00",
    })
  return list.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
}

export const sessions = build()
export const sessionById = (id: string) => sessions.find((s) => s.id === id)
export const sessionsOn = (date: string) =>
  sessions.filter((s) => s.date === date)
export const sessionsForTrainer = (trainerId: string) =>
  sessions.filter((s) => batchById(s.batchId).trainerIds.includes(trainerId))
export const sessionsForBatch = (batchId: string) =>
  sessions.filter((s) => s.batchId === batchId)

export const trainerName = (s: ClassSession) =>
  (s.trainerId ? trainerById(s.trainerId)?.name : undefined) ?? "Not assigned"

// ---- Attendance (plan module 6) ----

export type Mark = "Present" | "Late" | "Absent" | "Excused"
export const marks: Mark[] = ["Present", "Late", "Absent", "Excused"]

export type AttendanceRow = {
  studentId: string
  name: string
  mark: Mark | null
}

/** Marks for a session; earlier days are fully marked, today's classes are still to mark. */
export function attendanceFor(session: ClassSession): AttendanceRow[] {
  const roster = studentsInBatch(session.batchId).filter(
    (s) => s.status !== "Withdrawn",
  )
  return roster.map((s) => {
    if (
      session.status !== "Completed" ||
      session.date === TODAY ||
      s.status === "Enrolled"
    )
      return { studentId: s.id, name: s.name, mark: null }
    const roll = hash(session.id + s.id) % 100
    const mark: Mark =
      roll < s.attendance - 8
        ? "Present"
        : roll < s.attendance
          ? "Late"
          : roll < s.attendance + 5
            ? "Excused"
            : "Absent"
    return { studentId: s.id, name: s.name, mark }
  })
}

/** Attendance % per batch over completed sessions (present + late count as attended). */
export function batchAttendance(batchId: string) {
  const done = sessionsForBatch(batchId).filter((s) => s.status === "Completed")
  let attended = 0
  let total = 0
  for (const s of done) {
    for (const r of attendanceFor(s)) {
      if (!r.mark || r.mark === "Excused") continue
      total++
      if (r.mark !== "Absent") attended++
    }
  }
  return {
    sessions: done.length,
    rate: total ? Math.round((attended / total) * 100) : 0,
  }
}

export const runningBatches = batches.filter((b) => b.status === "Running")
