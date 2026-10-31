"use client"

import { useSyncExternalStore } from "react"
import { Building2 } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useOptionalTenant } from "@/components/layout/tenant-provider"
import {
  CAMPUS_COOKIE,
  campusLabel,
  seesAllCampuses,
  showCampusSwitcher,
  type CampusChoice,
} from "@/lib/campus"
import { SESSION_COOKIE, decodeSession, readCookie } from "@/lib/session"

// Campus picked in the topbar, kept in a cookie so the server can filter by it
// once the API exists. Lists filter by campus module by module in later phases.

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const readChoice = (): CampusChoice => readCookie(CAMPUS_COOKIE) ?? "all"
const readCanSeeAll = () => {
  const role = decodeSession(readCookie(SESSION_COOKIE))?.role
  return role ? seesAllCampuses(role) : false
}

/** The campus being viewed ("all" for institute-wide roles by default). */
export function useCampus() {
  const campusId = useSyncExternalStore(subscribe, readChoice, () => "all")
  function setCampus(id: CampusChoice) {
    document.cookie = `${CAMPUS_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    listeners.forEach((l) => l())
  }
  return { campusId, setCampus }
}

export function CampusSwitcher() {
  const campuses = useOptionalTenant()?.campuses ?? []
  const canSeeAll = useSyncExternalStore(subscribe, readCanSeeAll, () => false)
  const { campusId, setCampus } = useCampus()
  if (!showCampusSwitcher(campuses, canSeeAll)) return null

  const items = [
    { value: "all", label: "All campuses" },
    ...campuses.map((c) => ({ value: c.id, label: c.name })),
  ]
  return (
    <Select
      value={campusId}
      onValueChange={(v) => v && setCampus(v)}
      items={items}
    >
      <SelectTrigger
        size="sm"
        aria-label="Campus"
        className="hidden gap-1 md:flex"
      >
        <Building2 className="size-3.5 text-muted-foreground" />
        <SelectValue>{campusLabel(campuses, campusId)}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
