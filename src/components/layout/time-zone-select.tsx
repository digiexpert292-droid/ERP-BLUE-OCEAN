"use client"

import { useSyncExternalStore } from "react"
import { Globe } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Campus time zones from the plan: Pakistan, Saudi Arabia, Spain/Portugal.
export const timeZones = [
  { value: "Asia/Karachi", label: "Pakistan (PKT)", short: "PKT" },
  { value: "Asia/Riyadh", label: "Saudi Arabia (AST)", short: "AST" },
  { value: "Europe/Madrid", label: "Spain (CET)", short: "CET" },
  { value: "Europe/Lisbon", label: "Portugal (WET)", short: "WET" },
]

const STORAGE_KEY = "bo-time-zone"
const DEFAULT_ZONE = timeZones[0]!.value
const listeners = new Set<() => void>()

function readZone() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && timeZones.some((z) => z.value === saved)) return saved
  } catch {}
  return DEFAULT_ZONE
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The viewer's chosen time zone (saved in this browser). */
export function useTimeZone() {
  return useSyncExternalStore(subscribe, readZone, () => DEFAULT_ZONE)
}

export function TimeZoneSelect() {
  const zone = useTimeZone()

  function change(value: string | null) {
    if (!value) return
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {}
    listeners.forEach((l) => l())
  }

  return (
    <Select
      value={zone}
      onValueChange={change}
      items={timeZones.map((z) => ({ value: z.value, label: z.short }))}
    >
      <SelectTrigger
        size="sm"
        aria-label="Time zone"
        className="hidden gap-1 sm:flex"
      >
        <Globe className="size-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {timeZones.map((z) => (
          <SelectItem key={z.value} value={z.value}>
            {z.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
