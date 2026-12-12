"use client"

import { useState, useTransition } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AiBadge } from "@/components/ai/ai-badge"
import { useOptionalAi } from "@/components/ai/ai-provider"
import { runSummary } from "@/lib/ai/actions"
import type { AiAnswer } from "@/lib/ai/engine"

/** Owner dashboard card: an AI read-out of today, made on request (20 credits). */
export function DailySummary() {
  const ai = useOptionalAi()
  const [summary, setSummary] = useState<AiAnswer | null>(null)
  const [pending, start] = useTransition()
  if (!ai?.visible("summary")) return null

  function generate() {
    const blocked = ai!.blocked("summary")
    if (blocked) return toast.error(blocked)
    start(async () => {
      const res = await runSummary()
      if (!res.ok) return void toast.error(res.error)
      ai!.spend(res.cost)
      setSummary(res.data)
    })
  }

  return (
    <Card className="mb-4 border-violet-500/30">
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4 text-violet-600" /> AI daily summary
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={generate}
            disabled={pending}
          >
            {pending && <Loader2 className="animate-spin" />}
            {summary ? "Refresh" : "Generate"}
          </Button>
        </div>
        {summary ? (
          <div className="grid gap-2 text-sm">
            <AiBadge className="w-fit" />
            <p>{summary.text}</p>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {summary.items?.map((i) => (
                <li key={i.title}>
                  <span className="font-medium">{i.title}:</span> {i.detail}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            A short read-out of attendance, fees and classes for
            today. Uses 20 credits.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
