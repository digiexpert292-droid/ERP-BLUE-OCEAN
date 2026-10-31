"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/shared/status-badge"

export type FeatureFlag = {
  key: string
  label: string
  description: string
  enabled: boolean
  rollout: "All" | "Beta institutes" | "Internal"
}

/** Switches for features still being rolled out (demo state until the API exists). */
export function FeatureFlags({ flags }: { flags: FeatureFlag[] }) {
  const [on, setOn] = useState(
    Object.fromEntries(flags.map((f) => [f.key, f.enabled])),
  )
  return (
    <ul className="divide-y">
      {flags.map((f) => (
        <li key={f.key} className="flex items-start gap-3 py-3">
          <div className="min-w-0 flex-1">
            <label
              htmlFor={`flag-${f.key}`}
              className="flex flex-wrap items-center gap-2 text-sm font-medium"
            >
              {f.label}
              <StatusBadge status={f.rollout} tone="neutral" />
            </label>
            <p className="text-xs text-muted-foreground">
              {f.description} <span className="font-mono">{f.key}</span>
            </p>
          </div>
          <Switch
            id={`flag-${f.key}`}
            checked={on[f.key]}
            onCheckedChange={(v) => {
              setOn((s) => ({ ...s, [f.key]: v }))
              toast.success(`${f.label} ${v ? "on" : "off"}`, {
                description: `${f.rollout}. (Demo)`,
              })
            }}
          />
        </li>
      ))}
    </ul>
  )
}
