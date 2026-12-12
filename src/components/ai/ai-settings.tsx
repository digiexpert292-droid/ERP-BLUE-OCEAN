"use client"

import { Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Switch } from "@/components/ui/switch"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { useAi } from "@/components/ai/ai-provider"
import { aiFeatures } from "@/lib/ai/rules"
import { formatNumber } from "@/lib/format"

const meterTone = { ok: "success", low: "warning", out: "danger" } as const

/** Credit meter, whether the AI service is connected and a switch per feature. */
export function AiSettings({ canEdit }: { canEdit: boolean }) {
  const { state, meter, toggle } = useAi()

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardContent>
          <SectionTitle
            title="Features"
            description="A feature that is off disappears for every staff member and student."
          />
          <ul className="grid gap-4">
            {aiFeatures.map((f) => {
              const on = !state.off.includes(f.id)
              return (
                <li key={f.id} className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 size-4 text-violet-600" />
                  <label htmlFor={`ai-${f.id}`} className="flex-1 text-sm">
                    <span className="font-medium">{f.label}</span>
                    <span className="block text-muted-foreground">
                      {f.description} {f.cost} credits each.
                    </span>
                  </label>
                  <Switch
                    id={`ai-${f.id}`}
                    checked={on}
                    disabled={!canEdit}
                    onCheckedChange={async (v) => {
                      const error = await toggle(f.id, v)
                      if (error) toast.error(error)
                      else
                        toast.success(
                          `${f.label} ${v ? "switched on" : "switched off"}`,
                        )
                    }}
                  />
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
      <div className="grid content-start gap-4">
        <Card>
          <CardContent className="grid gap-3">
            <SectionTitle
              title="Credits this month"
              action={
                <StatusBadge
                  status={
                    meter.tone === "out"
                      ? "Used up"
                      : meter.tone === "low"
                        ? "Running low"
                        : "Healthy"
                  }
                  tone={meterTone[meter.tone]}
                />
              }
            />
            <p className="text-2xl font-semibold tabular-nums">
              {formatNumber(meter.left)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                left of {formatNumber(state.limit)}
              </span>
            </p>
            <Progress value={meter.percent} />
            <p className="text-xs text-muted-foreground">
              {meter.percent}% used. Credits reset on the 1st of each month.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-2">
            <SectionTitle
              title="AI service"
              action={
                <StatusBadge
                  status={state.ready ? "Connected" : "AI is off"}
                  tone={state.ready ? "success" : "neutral"}
                />
              }
            />
            <p className="text-sm text-muted-foreground">
              {state.ready
                ? "Answers come from Claude. Only summary numbers are sent, never contact details."
                : "No AI key is set on the server, so AI features are hidden from answers. Ask your administrator to add the Anthropic key."}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
