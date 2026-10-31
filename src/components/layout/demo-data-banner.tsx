"use client"

import { useSyncExternalStore } from "react"
import { Info, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useOptionalTenant } from "@/components/layout/tenant-provider"
import { DEFAULT_TENANT } from "@/lib/tenancy"

const KEY = "bo-demo-banner-hidden"
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const readHidden = () => {
  try {
    return sessionStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
}

/** Explains that sample institutes show Blue Ocean's records until they have their own. */
export function DemoDataBanner() {
  const slug = useOptionalTenant()?.slug
  const hidden = useSyncExternalStore(subscribe, readHidden, () => true)
  if (!slug || slug === DEFAULT_TENANT || hidden) return null
  return (
    <div className="text-ocean-700 mb-4 flex items-start gap-3 rounded-xl border border-ocean-500/30 bg-ocean-500/10 p-3 text-sm dark:text-wave-400">
      <Info className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1">
        Demo institute — sample records shown are Blue Ocean&apos;s until this
        institute&apos;s data is added.
      </p>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Hide this notice"
        onClick={() => {
          try {
            sessionStorage.setItem(KEY, "1")
          } catch {}
          listeners.forEach((l) => l())
        }}
      >
        <X />
      </Button>
    </div>
  )
}
