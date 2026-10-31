"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/shared/status-badge"
import { moduleDefs, plans, type ModuleId, type PlanId } from "@/lib/modules"
import { toggleModule } from "@/lib/platform-rules"

const nameOf = (id: ModuleId) => moduleDefs.find((m) => m.id === id)!.name
const categories = [...new Set(moduleDefs.map((m) => m.category))]

/**
 * Per-institute module switches. Turning one on brings what it needs; turning
 * one off takes what needs it. Saved on the server once the API exists.
 */
export function ModuleSwitches({
  instituteName,
  planId,
  initial,
}: {
  instituteName: string
  planId: PlanId
  initial: ModuleId[]
}) {
  const [enabled, setEnabled] = useState<ModuleId[]>(initial)
  const planModules = plans.find((p) => p.id === planId)!.modules
  const changed =
    enabled.length !== initial.length ||
    enabled.some((m) => !initial.includes(m))

  function flip(id: ModuleId, on: boolean) {
    const next = toggleModule(enabled, id, on)
    const also = on
      ? next.filter((m) => !enabled.includes(m) && m !== id)
      : enabled.filter((m) => !next.includes(m) && m !== id)
    setEnabled(next)
    toast.success(`${nameOf(id)} turned ${on ? "on" : "off"}`, {
      description: also.length
        ? `${on ? "Also turned on" : "Also turned off"}: ${also.map(nameOf).join(", ")}.`
        : undefined,
    })
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 text-sm">
        <p className="flex-1">
          <span className="font-medium">{enabled.length}</span> of{" "}
          {moduleDefs.filter((m) => m.status !== "planned").length} modules on
          for {instituteName}.{" "}
          <span className="text-muted-foreground">
            Modules outside the plan are billed as add-ons.
          </span>
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={!changed}
          onClick={() => setEnabled(initial)}
        >
          Undo changes
        </Button>
        <Button
          size="sm"
          disabled={!changed}
          onClick={() =>
            toast.success("Modules saved", {
              description: "Applies when the backend is connected. (Demo)",
            })
          }
        >
          Save
        </Button>
      </div>

      {categories.map((category) => (
        <Card key={category} className="gap-0 py-0">
          <CardContent className="px-0">
            <h3 className="border-b px-4 py-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {category}
            </h3>
            <ul className="divide-y">
              {moduleDefs
                .filter((m) => m.category === category)
                .map((m) => {
                  const planned = m.status === "planned"
                  const on = enabled.includes(m.id)
                  const inputId = `module-${m.id}`
                  return (
                    <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={inputId}
                          className="flex flex-wrap items-center gap-2 text-sm font-medium"
                        >
                          {m.name}
                          {planned && (
                            <StatusBadge status="Coming soon" tone="neutral" />
                          )}
                          {m.status === "beta" && (
                            <StatusBadge status="Beta" tone="info" />
                          )}
                          {on && !planModules.includes(m.id) && (
                            <StatusBadge status="Add-on" tone="warning" />
                          )}
                        </label>
                        <p className="text-xs text-muted-foreground">
                          {m.description}
                          {m.dependsOn.length > 0 &&
                            ` Needs ${m.dependsOn.map(nameOf).join(", ")}.`}
                        </p>
                      </div>
                      <Switch
                        id={inputId}
                        checked={on}
                        disabled={planned || m.id === "core"}
                        onCheckedChange={(v) => flip(m.id, v)}
                        aria-label={m.name}
                      />
                    </li>
                  )
                })}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
