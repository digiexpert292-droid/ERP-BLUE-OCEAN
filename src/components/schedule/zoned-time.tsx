"use client"

import { useTimeZone } from "@/components/layout/time-zone-select"
import { zonedTime } from "@/lib/time"

/** A class or event time in campus time, e.g. "09:00–11:00". */
export function ZonedRange({
  date,
  start,
  end,
}: {
  date: string
  start: string
  end?: string
}) {
  const zone = useTimeZone()
  return (
    <span className="tabular-nums">
      {zonedTime(date, start, zone)}
      {end && `–${zonedTime(date, end, zone)}`}
    </span>
  )
}
