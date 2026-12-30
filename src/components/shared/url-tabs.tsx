"use client"

import type { ComponentProps } from "react"
import { useSearchParams } from "next/navigation"
import { Tabs } from "@/components/ui/tabs"

// Tabs whose open tab is `?tab=<value>` in the address. A link to another tab
// of the page you are already on then switches it; tabs that only read the
// address once, on first load, stay where they are.

export function UrlTabs({
  values,
  ...props
}: Omit<
  ComponentProps<typeof Tabs>,
  "value" | "defaultValue" | "onValueChange"
> & {
  /** Every tab on the page; the first one opens when the address names none. */
  values: readonly string[]
}) {
  const params = useSearchParams()
  const asked = params.get("tab")
  const open = asked && values.includes(asked) ? asked : values[0]
  return (
    <Tabs
      {...props}
      value={open}
      onValueChange={(value) => {
        const next = new URLSearchParams(params)
        next.set("tab", String(value))
        window.history.replaceState(null, "", `?${next}`)
      }}
    />
  )
}
