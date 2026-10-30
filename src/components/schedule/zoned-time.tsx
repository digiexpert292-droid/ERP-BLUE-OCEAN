"use client"

import { useTimeZone } from "@/components/layout/time-zone-select"
import { zoneShort, zonedTime } from "@/lib/time"

/** Campus time shown in the viewer's chosen zone, e.g. "05:00–07:00 CET". */
export function ZonedRange({
  date,
  start,
  end,
  showZone = true,
}: {
  date: string
  start: string
  end?: string
  showZone?: boolean
}) {
  const zone = useTimeZone()
  return (
    <span className="tabular-nums">
      {zonedTime(date, start, zone)}
      {end && `–${zonedTime(date, end, zone)}`}
      {showZone && (
        <span className="ml-1 text-muted-foreground">{zoneShort(zone)}</span>
      )}
    </span>
  )
}

export function ZoneLabel() {
  const zone = useTimeZone()
  return <>{zoneShort(zone)}</>
}
