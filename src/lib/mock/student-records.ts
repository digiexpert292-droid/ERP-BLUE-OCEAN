import { batchById, courseById } from "@/lib/mock/academics"
import { resultsFor } from "@/lib/mock/exams"
import { paymentsForStudent } from "@/lib/mock/finance"
import { trainerById, type Student } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

// Per-student history for the profile tabs, derived deterministically from the student id.

function seedFrom(id: string) {
  let s = [...id].reduce((a, c) => a + c.charCodeAt(0) * 31, 7)
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

export type AttendanceMark = "Present" | "Late" | "Absent" | "Excused"

const sessionDates = [
  "28 Oct",
  "27 Oct",
  "23 Oct",
  "22 Oct",
  "21 Oct",
  "20 Oct",
  "16 Oct",
  "15 Oct",
  "14 Oct",
  "13 Oct",
  "9 Oct",
  "8 Oct",
]

export function attendanceFor(s: Student) {
  const r = seedFrom(s.id)
  const course = courseById(batchById(s.batchId).courseId)
  if (s.status === "Enrolled") return []
  return sessionDates.map((date, i) => {
    const roll = r() * 100
    const mark: AttendanceMark =
      roll < s.attendance - 8
        ? "Present"
        : roll < s.attendance
          ? "Late"
          : roll < s.attendance + 6
            ? "Excused"
            : "Absent"
    return {
      date: `${date} 2026`,
      topic: course.units[i % course.units.length]!,
      mark,
    }
  })
}

export type TimelineEvent = {
  date: string
  type: "enrolment" | "payment" | "attendance" | "result" | "note" | "document"
  title: string
  detail: string
}

export function timelineFor(s: Student): TimelineEvent[] {
  const batch = batchById(s.batchId)
  const trainer = trainerById(batch.trainerIds[0] ?? "")
  const events: TimelineEvent[] = [
    {
      date: batch.start,
      type: "enrolment",
      title: `Enrolled in ${batch.code}`,
      detail: `${courseById(batch.courseId).name} · ${batch.mode}`,
    },
    {
      date: batch.start,
      type: "document",
      title: "Documents uploaded",
      detail: `${s.documents.filter((d) => d.status !== "Missing").length} of ${s.documents.length} received`,
    },
  ]
  paymentsForStudent(s.id).forEach((p) =>
    events.push({
      date: formatDate(p.date),
      type: "payment",
      title: `Payment received · ${p.allocations[0]?.label ?? "Fees"}`,
      detail: `${formatMoney(p.amount, p.currency)} · ${p.receipt}`,
    }),
  )
  if (s.attendance && s.attendance < 75)
    events.push({
      date: "22 Oct 2026",
      type: "attendance",
      title: "Attendance warning sent",
      detail: `Attendance ${s.attendance}% is below the 75% limit`,
    })
  const published = resultsFor(s).filter((r) => r.published)
  published.forEach((r) =>
    events.push({
      date: "15 Oct 2026",
      type: "result",
      title: `Result published · ${r.unit}`,
      detail: `${r.grade} (${r.score}%)`,
    }),
  )
  if (trainer)
    events.push({
      date: "10 Oct 2026",
      type: "note",
      title: `Note from ${trainer.name}`,
      detail: "Participates well in class; needs to submit drafts earlier.",
    })
  return events.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
}
