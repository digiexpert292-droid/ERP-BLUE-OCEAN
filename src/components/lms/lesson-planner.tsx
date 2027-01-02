"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Circle, Lock, Plus } from "lucide-react"
import { toast } from "sonner"
import { saveLessonPlan } from "@/server/modules/engagement/actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useUnsavedWarning } from "@/lib/use-unsaved-warning"
import { SectionTitle } from "@/components/shared/info-list"

export type PlanRow = {
  id: string
  batchId: string
  weekStart: string
  weekLabel: string
  topics: string[]
  notes: string
  taught: string[]
}

/** Weekly lesson plans per batch, built from the course syllabus. */
export function LessonPlanner({
  batches,
  plans: initial,
  syllabus,
  weeks,
  thisWeek,
  canEdit,
}: {
  batches: { id: string; code: string; courseId: string }[]
  plans: PlanRow[]
  /** courseId → units with topics */
  syllabus: Record<string, { unit: string; topics: string[] }[]>
  weeks: { start: string; label: string }[]
  /** Start of the week the planner opens on. */
  thisWeek: string
  /** Trainer switch "Add lessons and upload materials". */
  canEdit: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [plans, setPlans] = useState(initial)
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "")
  const [week, setWeek] = useState(thisWeek)
  /** Plans changed since they were last saved, as "batch|week". */
  const [unsaved, setUnsaved] = useState<string[]>([])
  useUnsavedWarning(unsaved.length > 0)
  const batch = batches.find((b) => b.id === batchId)
  if (!batch)
    return (
      <p className="text-sm text-muted-foreground">
        You have no batches to plan for yet.
      </p>
    )
  const units = syllabus[batch.courseId] ?? []
  const plan = plans.find((p) => p.batchId === batchId && p.weekStart === week)

  const keyOf = (p: { batchId: string; weekStart: string }) =>
    `${p.batchId}|${p.weekStart}`
  const isUnsaved = unsaved.includes(`${batchId}|${week}`)
  const savePlan = (next: PlanRow) => {
    setPlans((all) =>
      all.some((p) => p.id === next.id)
        ? all.map((p) => (p.id === next.id ? next : p))
        : [...all, next],
    )
    setUnsaved((all) =>
      all.includes(keyOf(next)) ? all : [...all, keyOf(next)],
    )
  }
  const togglePlanned = (topic: string) => {
    const base = plan ?? {
      id: `plan-${batchId}-${week}`,
      batchId,
      weekStart: week,
      weekLabel: weeks.find((w) => w.start === week)!.label,
      topics: [],
      notes: "",
      taught: [],
    }
    const removing = base.topics.includes(topic)
    savePlan({
      ...base,
      topics: removing
        ? base.topics.filter((t) => t !== topic)
        : [...base.topics, topic],
      // A topic taken out of the plan cannot stay marked as taught.
      taught: removing ? base.taught.filter((t) => t !== topic) : base.taught,
    })
  }

  return (
    <div className="grid gap-4">
      {!canEdit && (
        <p className="flex items-center gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" /> Changing lesson plans is switched
          off for your account.
        </p>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-48">
          <FieldLabel htmlFor="pl-batch">Batch</FieldLabel>
          <Select
            value={batchId}
            items={batches.map((b) => ({ value: b.id, label: b.code }))}
            onValueChange={(v) => v && setBatchId(v)}
          >
            <SelectTrigger id="pl-batch" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {batches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-56">
          <FieldLabel htmlFor="pl-week">Week</FieldLabel>
          <Select
            value={week}
            items={weeks.map((w) => ({ value: w.start, label: w.label }))}
            onValueChange={(v) => v && setWeek(v)}
          >
            <SelectTrigger id="pl-week" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {weeks.map((w) => (
                <SelectItem key={w.start} value={w.start}>
                  {w.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardContent className="grid gap-4">
            <SectionTitle
              title="Syllabus"
              description="Tick the topics you plan to teach this week."
            />
            {units.map((u) => (
              <div key={u.unit}>
                <p className="mb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {u.unit}
                </p>
                <div className="flex flex-wrap gap-2">
                  {u.topics.map((t) => {
                    const planned = plan?.topics.includes(t)
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={planned}
                        disabled={!canEdit}
                        onClick={() => togglePlanned(t)}
                        className={
                          planned
                            ? "rounded-full border border-primary bg-wave-50 px-3 py-1 text-sm ring-1 ring-primary dark:bg-wave-400/10"
                            : "rounded-full border px-3 py-1 text-sm hover:bg-accent/50"
                        }
                      >
                        {t}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {!units.length && (
              <p className="text-sm text-muted-foreground">
                No syllabus for this course yet.
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardContent className="grid gap-3">
            <SectionTitle
              title={week === thisWeek ? "This week's plan" : "Plan"}
              description={weeks.find((w) => w.start === week)?.label}
            />
            {plan?.topics.length ? (
              <ul className="grid gap-1.5">
                {plan.topics.map((t) => {
                  const done = plan.taught.includes(t)
                  return (
                    <li key={t}>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          savePlan({
                            ...plan,
                            taught: done
                              ? plan.taught.filter((x) => x !== t)
                              : [...plan.taught, t],
                          })
                        }
                        className="flex w-full items-center gap-2 text-start text-sm"
                      >
                        {done ? (
                          <CheckCircle2 className="size-4 text-success" />
                        ) : (
                          <Circle className="size-4 text-muted-foreground" />
                        )}
                        <span
                          className={
                            done
                              ? "line-through decoration-muted-foreground/50"
                              : ""
                          }
                        >
                          {t}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Plus className="size-4" /> Pick topics from the syllabus.
              </p>
            )}
            {plan && (
              <Textarea
                aria-label="Notes"
                disabled={!canEdit}
                rows={3}
                placeholder="Notes for the week"
                value={plan.notes}
                onChange={(e) => savePlan({ ...plan, notes: e.target.value })}
              />
            )}
            {isUnsaved && (
              <p role="status" className="text-sm text-warning">
                Changes not saved yet.
              </p>
            )}
            <Button
              className="w-fit"
              disabled={!canEdit || !plan || pending}
              onClick={() =>
                plan &&
                start(async () => {
                  const r = await saveLessonPlan({
                    batchId: plan.batchId,
                    weekStart: plan.weekStart,
                    topics: plan.topics,
                    taught: plan.taught,
                    notes: plan.notes,
                  })
                  if (!r.ok) return void toast.error(r.error)
                  setUnsaved((all) => all.filter((k) => k !== keyOf(plan)))
                  toast.success("Lesson plan saved", {
                    description: "Your coordinator sees the coverage.",
                  })
                  router.refresh()
                })
              }
            >
              Save plan
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
