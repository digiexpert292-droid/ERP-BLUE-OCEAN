// Front office rules: visitor stays, gate-pass windows, complaint flow. Data-free.
// Times are "YYYY-MM-DD HH:MM" strings in the institute's local time.

const minutes = (at: string) => Date.parse(at.replace(" ", "T")) / 60_000

export type VisitorStatus = "On site" | "Left" | "Overstayed"

/** Whether a visitor is still in, gone, or past the allowed stay (default 3 hours). */
export function visitorStatus(
  v: { inAt: string; outAt?: string },
  now: string,
  maxMinutes = 180,
): VisitorStatus {
  if (v.outAt) return "Left"
  return minutes(now) - minutes(v.inAt) > maxMinutes ? "Overstayed" : "On site"
}

export type GatePassStatus = "Valid" | "Used" | "Expired" | "Not yet valid"

/** A gate pass is valid from its start to its return time (both inclusive) on its date. */
export function gatePassStatus(
  p: { date: string; from: string; until: string; returnedAt?: string },
  now: string,
): GatePassStatus {
  if (p.returnedAt) return "Used"
  const t = minutes(now)
  if (t < minutes(`${p.date} ${p.from}`)) return "Not yet valid"
  return t > minutes(`${p.date} ${p.until}`) ? "Expired" : "Valid"
}

export type ComplaintStatus = "Open" | "In progress" | "Resolved" | "Closed"

const complaintFlow: ComplaintStatus[] = [
  "Open",
  "In progress",
  "Resolved",
  "Closed",
]

/** The next status in the complaint flow, or null once closed. */
export function nextComplaintStatus(
  s: ComplaintStatus,
): ComplaintStatus | null {
  return complaintFlow[complaintFlow.indexOf(s) + 1] ?? null
}
