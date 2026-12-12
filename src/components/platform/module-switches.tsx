"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/shared/status-badge"
import { moduleDefs, type ModuleId } from "@/lib/modules"
import { toggleModule } from "@/lib/platform-rules"
import { saveInstituteModules } from "@/server/platform/actions"

const nameOf = (id: ModuleId) => moduleDefs.find((m) => m.id === id)!.name
const categories = [...new Set(moduleDefs.map((m) => m.category))]
/** Modules an institute can actually use; planned ones are listed but locked. */
const offered = moduleDefs.filter((m) => m.status !== "planned")

/**
 * Per-institute module switches. Turning one on brings what it needs; turning
 * one off takes what needs it. A switched-off module locks its screens at the
 * institute within a minute.
 */
export function ModuleSwitches({
  slug,
  instituteName,
  planModules,
  initial,
}: {
  slug: string
  instituteName: string
  planModules: ModuleId[]
  initial: ModuleId[]
}) {
  const router = useRouter()
  const [enabled, setEnabled] = useState<ModuleId[]>(initial)
  const [saving, startSaving] = useTransition()

  const save = () =>
    startSaving(async () => {
      const result = await saveInstituteModules({ slug, modules: enabled })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Modules saved")
      router.refresh()
    })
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
          <span className="font-medium">
            {offered.filter((m) => enabled.includes(m.id)).length}
          </span>{" "}
          of {offered.length} modules on for {instituteName}.{" "}
          <span className="text-muted-foreground">
            Modules outside the plan are marked as add-ons.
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
        <Button size="sm" disabled={!changed || saving} onClick={save}>
          {saving ? "Saving…" : "Save"}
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
