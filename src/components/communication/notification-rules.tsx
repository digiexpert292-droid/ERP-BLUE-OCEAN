"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  CHANNELS,
  LIVE_CHANNELS,
  type NotificationRule,
} from "@/lib/comms-rules"
import { cn } from "@/lib/utils"
import { saveNotificationRule } from "@/server/modules/comms/actions"

const BUILT_IN = "built-in"

/** Automatic notifications: class changes, assignments, results, attendance, fees. */
export function NotificationRules({
  initial,
  templates,
  canEdit,
}: {
  initial: NotificationRule[]
  templates: { id: string; name: string }[]
  canEdit: boolean
}) {
  const [rules, setRules] = useState(initial)
  const [pending, startTransition] = useTransition()
  const templateItems = [
    { value: BUILT_IN, label: "Built-in wording" },
    ...templates.map((t) => ({ value: t.id, label: t.name })),
  ]

  function update(rule: NotificationRule, patch: Partial<NotificationRule>) {
    const next = { ...rule, ...patch }
    const before = rules
    setRules((all) => all.map((r) => (r.id === rule.id ? next : r)))
    startTransition(async () => {
      const r = await saveNotificationRule({
        key: next.id,
        enabled: next.enabled,
        channels: next.channels,
        templateId: next.templateId ?? null,
      })
      if (r.ok) toast.success(`Saved “${next.event}”`)
      else {
        setRules(before)
        toast.error(r.error)
      }
    })
  }

  return (
    <Card className="gap-0 p-0">
      <p className="border-b px-4 py-3 text-xs text-muted-foreground">
        Portal is always on. WhatsApp and SMS are recorded only and switch on
        once a provider is chosen.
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
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {CHANNELS.map((c) => {
                  const on = c === "Portal" || r.channels.includes(c)
                  const later = !LIVE_CHANNELS.includes(c)
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      disabled={
                        !canEdit || pending || c === "Portal" || !r.enabled
                      }
                      onClick={() =>
                        update(r, {
                          channels: on
                            ? r.channels.filter((x) => x !== c)
                            : [...r.channels, c],
                        })
                      }
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
                        on
                          ? "bg-ocean-500/10 text-ocean-600 ring-ocean-500/30 dark:text-wave-400"
                          : "text-muted-foreground ring-border",
                      )}
                    >
                      {c}
                      {later && " · coming later"}
                    </button>
                  )
                })}
                {templates.length > 0 && (
                  <Select
                    value={r.templateId ?? BUILT_IN}
                    items={templateItems}
                    disabled={!canEdit || pending || !r.enabled}
                    onValueChange={(v) =>
                      update(r, {
                        templateId: !v || v === BUILT_IN ? null : v,
                      })
                    }
                  >
                    <SelectTrigger
                      className="h-7 min-w-40 text-xs"
                      aria-label={`Template for ${r.event}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {templateItems.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={r.enabled}
                disabled={!canEdit || pending}
                onCheckedChange={(on) => update(r, { enabled: on })}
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
