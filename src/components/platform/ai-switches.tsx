"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Switch } from "@/components/ui/switch"
import { formatNumber } from "@/lib/format"

export type AiInstitute = {
  slug: string
  name: string
  plan: string
  enabled: boolean
  used: number
  limit: number
}

/** Turns AI features on or off per institute (demo state until the API exists). */
export function AiSwitches({ institutes }: { institutes: AiInstitute[] }) {
  const [on, setOn] = useState(
    Object.fromEntries(institutes.map((i) => [i.slug, i.enabled])),
  )
  return (
    <ul className="divide-y">
      {institutes.map((i) => (
        <li key={i.slug} className="flex items-center gap-3 py-3">
          <label htmlFor={`ai-${i.slug}`} className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">{i.name}</span>
            <span className="block text-xs text-muted-foreground">
              {i.plan} ·{" "}
              {i.limit
                ? `${formatNumber(i.used)} of ${formatNumber(i.limit)} credits`
                : "No credits included"}
            </span>
          </label>
          <Switch
            id={`ai-${i.slug}`}
            checked={on[i.slug]}
            onCheckedChange={(v) => {
              setOn((s) => ({ ...s, [i.slug]: v }))
              toast.success(`AI ${v ? "enabled" : "disabled"} for ${i.name}`, {
                description: v
                  ? "Uses the AI module and its credit pack. (Demo)"
                  : "Staff and students no longer see AI tools. (Demo)",
              })
            }}
          />
        </li>
      ))}
    </ul>
  )
}
