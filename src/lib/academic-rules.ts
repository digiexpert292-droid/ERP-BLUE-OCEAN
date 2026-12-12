// Intake and batch status follow from their dates, so they are worked out when
// read instead of being stored and going stale. Dates are ISO "YYYY-MM-DD".

export type BatchStatusLabel = "Upcoming" | "Running" | "Completed"
export type IntakeStatusLabel = "Open for admission" | "Running" | "Closed"

export function batchStatusOn(
  start: string,
  end: string,
  today: string,
): BatchStatusLabel {
  if (today < start) return "Upcoming"
  if (today > end) return "Completed"
  return "Running"
}

/** An intake that has not started takes admissions only while it is open. */
export function intakeStatusOn(
  start: string,
  end: string,
  isOpen: boolean,
  today: string,
): IntakeStatusLabel {
  if (today > end) return "Closed"
  if (today >= start) return "Running"
  return isOpen ? "Open for admission" : "Closed"
}

/** The end date must not come before the start date. */
export function datesInOrder(start: string, end: string): boolean {
  return start <= end
}
