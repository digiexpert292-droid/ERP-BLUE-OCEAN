import { addDays, weekdayIndex } from "@/lib/time"

// Pure HR rules, safe to import in client components (no sample data).

export const OFFICE = { start: "09:00", end: "17:00", graceMinutes: 15 }

/** Monthly teaching load counted in full-time salaries; extra hours are paid on top. */
export const TEACHING_LOAD = 60

/** Monday–Saturday days between two dates (inclusive), skipping the given holidays. */
export function countWorkingDays(from: string, to: string, holidays: string[]) {
  const off = new Set(holidays)
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1))
    if (weekdayIndex(d) !== 6 && !off.has(d)) n++
  return n
}
