import { batchById } from "@/lib/mock/academics"
import { sessions, trainerName } from "@/lib/mock/sessions"

// One shared calendar (plan module 4): classes, exams, events, holidays, deadlines.

export type CalendarType = "class" | "exam" | "event" | "holiday" | "deadline"

export type CalendarItem = {
  id: string
  date: string
  start?: string
  end?: string
  title: string
  sub?: string
  type: CalendarType
  href?: string
  cancelled?: boolean
}

export const holidays = [
  { date: "2026-11-09", name: "Iqbal Day" },
  { date: "2026-12-25", name: "Quaid-e-Azam Day" },
  { date: "2027-02-05", name: "Kashmir Solidarity Day" },
]

export const events = [
  {
    id: "ev-induction",
    date: "2026-10-10",
    start: "10:00",
    end: "13:00",
    name: "Fall 2026 induction day",
    audience: "New students",
  },
  {
    id: "ev-workshop",
    date: "2026-10-31",
    start: "11:00",
    end: "13:00",
    name: "Workshop: CV & interview skills",
    audience: "All students",
  },
  {
    id: "ev-ptm",
    date: "2026-11-07",
    start: "10:00",
    end: "13:00",
    name: "Parent–teacher meeting",
    audience: "BTEC L3 batches",
  },
  {
    id: "ev-graduation",
    date: "2026-11-15",
    start: "16:00",
    end: "19:00",
    name: "Graduation ceremony 2026",
    audience: "Everyone",
  },
  {
    id: "ev-uk",
    date: "2026-11-21",
    start: "15:00",
    end: "16:30",
    name: "Seminar: Top-up degrees in the UK",
    audience: "HND students",
  },
  {
    id: "ev-orientation",
    date: "2027-02-08",
    start: "10:00",
    end: "12:00",
    name: "Spring 2027 orientation",
    audience: "New students",
  },
]

const exams = [
  {
    id: "ex-hnd-bus",
    date: "2026-11-12",
    start: "10:00",
    end: "12:00",
    name: "Mock exam · Human Resource Management",
    batch: "HND Business B2",
  },
  {
    id: "ex-hnc-com",
    date: "2026-11-18",
    start: "09:00",
    end: "11:00",
    name: "Networking assessment",
    batch: "HNC Computing C1",
  },
  {
    id: "ex-btec",
    date: "2026-11-26",
    start: "11:00",
    end: "13:00",
    name: "Anatomy & Physiology test",
    batch: "BTEC L3 Health H1",
  },
]

const deadlines = [
  {
    id: "dl-marketing",
    date: "2026-11-04",
    name: "Assignment due: Marketing Plan",
    sub: "HND Business B2",
  },
  {
    id: "dl-fee",
    date: "2026-11-05",
    name: "Fee instalment 2 due",
    sub: "All Fall 2026 students",
  },
  {
    id: "dl-db",
    date: "2026-10-30",
    name: "Assignment due: Database Design",
    sub: "HNC Computing C1",
  },
]

export const calendarItems: CalendarItem[] = ([] as CalendarItem[])
  .concat(
    sessions.map((s) => ({
      id: s.id,
      date: s.date,
      start: s.start,
      end: s.end,
      title: batchById(s.batchId).code,
      sub: `${s.topic} · ${trainerName(s)}`,
      type: "class" as const,
      href: `/admin/classes/${s.id}`,
      cancelled: s.status === "Cancelled",
    })),
    exams.map((e) => ({
      id: e.id,
      date: e.date,
      start: e.start,
      end: e.end,
      title: e.name,
      sub: e.batch,
      type: "exam" as const,
    })),
    events.map((e) => ({
      id: e.id,
      date: e.date,
      start: e.start,
      end: e.end,
      title: e.name,
      sub: e.audience,
      type: "event" as const,
    })),
    holidays.map((h) => ({
      id: `hol-${h.date}`,
      date: h.date,
      title: h.name,
      sub: "Public holiday · campus closed",
      type: "holiday" as const,
    })),
    deadlines.map((d) => ({
      id: d.id,
      date: d.date,
      title: d.name,
      sub: d.sub,
      type: "deadline" as const,
    })),
  )
  .sort((a, b) =>
    (a.date + (a.start ?? "00:00")).localeCompare(
      b.date + (b.start ?? "00:00"),
    ),
  )
