"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { ArrowRight, Circle, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { setupProgress, setupSteps, type SetupStepId } from "@/lib/setup-rules"

const KEY = "bo-setup-checklist-hidden"
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const readHidden = () => {
  try {
    return sessionStorage.getItem(KEY) === "1"
  } catch {
    return false
  }
}

/** Dashboard card while an institute's setup is unfinished. */
export function SetupChecklist({
  name,
  done,
}: {
  name: string
  done: SetupStepId[]
}) {
  const hidden = useSyncExternalStore(subscribe, readHidden, () => false)
  const p = setupProgress(done)
  if (p.complete || hidden) return null
  const next = setupSteps.filter((s) => !done.includes(s.id)).slice(0, 3)
  const percent = Math.round((p.done / p.total) * 100)

  return (
    <Card className="mb-4 gap-0 border-ocean-500/30 bg-ocean-500/5 p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Finish setting up {name}</p>
          <p className="text-sm text-muted-foreground">
            {p.done} of {p.total} done · {p.required - p.requiredDone} required
            step{p.required - p.requiredDone === 1 ? "" : "s"} left
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Hide for now"
          onClick={() => {
            try {
              sessionStorage.setItem(KEY, "1")
            } catch {}
            listeners.forEach((l) => l())
          }}
        >
          <X />
        </Button>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Setup progress"
      >
        <div
          className="h-full rounded-full bg-ocean-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <CardContent className="mt-4 grid gap-2 px-0 sm:grid-cols-3">
        {next.map((s) => (
          <Link
            key={s.id}
            href={s.href}
            className="flex items-center gap-2 rounded-lg border bg-card p-3 text-sm hover:bg-accent/50"
          >
            <Circle className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{s.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {s.optional ? "Optional · " : ""}
                {s.description}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
