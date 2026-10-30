"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import type { Channel, NotificationRule } from "@/lib/mock/communication"
import { cn } from "@/lib/utils"

const allChannels: Channel[] = ["Portal", "Email", "WhatsApp", "SMS"]

/** Automatic notifications from the plan: class changes, assignments, quizzes, marks, attendance, fees. */
export function NotificationRules({
  initial,
}: {
  initial: NotificationRule[]
}) {
  const [rules, setRules] = useState(initial)

  function update(id: string, patch: Partial<NotificationRule>, msg: string) {
    setRules((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    toast.success(msg)
  }

  return (
    <Card className="gap-0 p-0">
      <p className="border-b px-4 py-3 text-xs text-muted-foreground">
        Portal is always on. WhatsApp and SMS are prepared now and switch on in
        a later phase.
      </p>
      <ul className="divide-y">
        {rules.map((r) => (
          <li
            key={r.id}
            className={cn(
              "grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-center",
              !r.enabled && "opacity-60",
            )}
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">{r.event}</p>
              <p className="text-xs text-muted-foreground">
                {r.when} · to {r.audience}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allChannels.map((c) => {
                  const on = r.channels.includes(c)
                  const later = c === "WhatsApp" || c === "SMS"
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      disabled={c === "Portal" || !r.enabled}
                      onClick={() =>
                        update(
                          r.id,
                          {
                            channels: on
                              ? r.channels.filter((x) => x !== c)
                              : [...r.channels, c],
                          },
                          `${c} ${on ? "off" : "on"} for “${r.event}”`,
                        )
                      }
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                        on
                          ? "bg-ocean-500/10 text-ocean-600 ring-ocean-500/30 dark:text-wave-400"
                          : "text-muted-foreground ring-border",
                      )}
                    >
                      {c}
                      {later && " ·later"}
                    </button>
                  )
                })}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={r.enabled}
                onCheckedChange={(on) =>
                  update(
                    r.id,
                    { enabled: on },
                    `${r.event}: ${on ? "on" : "off"}`,
                  )
                }
                aria-label={`Enable ${r.event}`}
              />
              {r.enabled ? "On" : "Off"}
            </label>
          </li>
        ))}
      </ul>
    </Card>
  )
}
