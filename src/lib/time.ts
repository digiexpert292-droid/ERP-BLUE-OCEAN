// Class times are stored in Pakistan time (the campus zone) and shown in each
// viewer's own zone. Pakistan has no daylight saving, so PKT is always UTC+5.

export const CAMPUS_ZONE = "Asia/Karachi"
const PKT_OFFSET_MINUTES = 5 * 60

/** Mock "today" for the frontend-first build, so dashboards and sessions agree. */
export const TODAY = "2026-10-28"

/** UTC instant for a campus-local date ("2026-10-28") and time ("14:30"). */
export function campusInstant(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number]
  const [hh, mm] = time.split(":").map(Number) as [number, number]
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - PKT_OFFSET_MINUTES * 60_000)
}

/** "14:30" in the given zone for a campus date/time. */
export function zonedTime(date: string, time: string, zone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(campusInstant(date, time))
}

/** Day shift (−1, 0, +1) when a campus time falls on another date in `zone`. */
export function zonedDayShift(
  date: string,
  time: string,
  zone: string,
): number {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(
    campusInstant(date, time),
  )
  return Math.round((Date.parse(local) - Date.parse(date)) / 86_400_000)
}

export function zoneShort(zone: string): string {
  return (
    {
      "Asia/Karachi": "PKT",
      "Asia/Riyadh": "AST",
      "Europe/Madrid": "CET",
      "Europe/Lisbon": "WET",
    }[zone] ?? zone
  )
}

// ---- Plain calendar-date helpers (ISO "YYYY-MM-DD", no time zone involved) ----

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekdayIndex(date))
}

export function formatDate(
  date: string,
  opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
) {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  )
}

export function minutes(time: string): number {
  const [h, m] = time.split(":").map(Number) as [number, number]
  return h * 60 + m
}

/** True when two [start, end) time ranges overlap. */
export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
) {
  return minutes(aStart) < minutes(bEnd) && minutes(bStart) < minutes(aEnd)
}
