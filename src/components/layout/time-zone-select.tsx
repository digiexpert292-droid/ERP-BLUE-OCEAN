"use client"

import { useOptionalTenant } from "@/components/layout/tenant-provider"

// The institute runs in one time zone (Settings › Institute); there is no
// per-person picker.

const DEFAULT_ZONE = "Asia/Karachi"

/** The institute's time zone. */
export function useTimeZone() {
  return useOptionalTenant()?.settings.timeZone ?? DEFAULT_ZONE
}
