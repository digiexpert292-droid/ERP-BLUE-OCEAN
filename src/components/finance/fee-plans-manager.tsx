"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Pencil, Plus, Wallet } from "lucide-react"
import { toast } from "sonner"
import { DeleteButton } from "@/components/shared/delete-button"
import { RecordsView } from "@/components/shared/records-view"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { EmptyState } from "@/components/shared/empty-state"
import {
  buildInstalments,
  type FeePlan,
  paymentSchedules,
  planTotal,
  scheduleById,
} from "@/lib/finance-rules"
import { formatMoney, type Currency } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"
import type { FeePlanView, PlanCourse } from "@/server/modules/fees/plans"
import {
  createFeePlan,
  deleteFeePlan,
  updateFeePlan,
} from "@/server/modules/fees/actions"

/** A plan being added or edited; `invoices` > 0 locks its amounts. */
type Draft = FeePlan & { invoices: number }

const blank = (courseId: string, currency: Currency): Draft => ({
  id: "",
  courseId,
  name: "",
  currency,
  admission: 0,
  tuition: 0,
  exam: 0,
  scheduleId: "4",
  lateFee: 2000,
  graceDays: 7,
  active: true,
  invoices: 0,
})

export function FeePlansManager({
  plans,
  courses,
  canEdit,
  today,
}: {
  plans: FeePlanView[]
  courses: PlanCourse[]
  canEdit: boolean
  /** Campus date, for the instalment preview. */
  today: string
}) {
  const router = useRouter()
  const homeCurrency = useTenant().settings.currency
  const [view, setView] = useState<RecordView>("list")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, startSaving] = useTransition()

  const shown = plans
  const byCourse = courses
    .map((c) => ({
      course: c,
      plans: shown.filter((p) => p.courseId === c.id),
    }))
    .filter((g) => g.plans.length)
  // A new plan is for a course that has no active plan yet.
  const unpriced = courses.filter(
    (c) => !plans.some((p) => p.courseId === c.id && p.active),
  )
  const courseChoices = draft?.id ? courses : unpriced

  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0
  const locked = !!draft && draft.invoices > 0
  const valid = !!draft && draft.name.trim().length > 2 && draft.tuition > 0
  const preview = draft
    ? buildInstalments(
        planTotal(draft),
        draft.scheduleId,
        today,
        draft.currency,
      )
    : []

  const fields = (p: Draft | FeePlanView) => ({
    name: p.name,
    admission: p.admission,
    tuition: p.tuition,
    exam: p.exam,
    scheduleId: p.scheduleId,
    lateFee: p.lateFee,
    graceDays: p.graceDays,
    active: p.active,
  })

  function run(send: () => ReturnType<typeof createFeePlan>, done: () => void) {
    startSaving(async () => {
      const result = await send()
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      done()
      router.refresh()
    })
  }

  function save() {
    if (!draft) return
    const d = draft
    if (d.id) {
      run(
        () => updateFeePlan({ id: d.id, ...fields(d) }),
        () => {
          toast.success(`${d.name} updated`, {
            description:
              "Applies to new invoices only; existing invoices keep their amounts.",
          })
          setDraft(null)
        },
      )
      return
    }
    const course = courses.find((c) => c.id === d.courseId)
    run(
      () =>
        createFeePlan({
          courseId: d.courseId,
          currency: d.currency,
          ...fields(d),
        }),
      () => {
        toast.success(`Fee plan added for ${course?.code ?? "the course"}`)
        setDraft(null)
      },
    )
  }

  function toggle(p: FeePlanView) {
    run(
      () => updateFeePlan({ id: p.id, ...fields(p), active: !p.active }),
      () =>
        toast(
          `${p.name} ${p.active ? "hidden from new enrolments" : "active again"}`,
        ),
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
        {byCourse.length > 0 && <ViewToggle view={view} onChange={setView} />}
        {canEdit && courses.length > 0 && !unpriced.length && (
          <p className="text-sm text-muted-foreground">
            Every course has a fee plan. Edit a plan to change its price.
          </p>
        )}
        {canEdit && unpriced.length > 0 && (
          <Button
            onClick={() => setDraft(blank(unpriced[0]!.id, homeCurrency))}
          >
            <Plus /> Add fee plan
          </Button>
        )}
      </div>

      {byCourse.length === 0 && (
        <EmptyState
          icon={Wallet}
          title="No fee plans yet"
          description={
            courses.length
              ? "Add a plan for each course; invoices are made from it when a student enrols."
              : "Add a course first, then give it a fee plan."
          }
        />
      )}

      <div className="grid gap-4">
        {byCourse.map(({ course, plans: list }) => (
          <Card key={course.id} className="gap-0 overflow-hidden py-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b bg-muted/40 px-4 py-3">
              <Link
                href={`/admin/courses/${course.id}`}
                className="font-semibold hover:text-ocean-500 dark:hover:text-wave-400"
              >
                {course.name}
              </Link>
              <span className="font-mono text-xs text-muted-foreground">
                {course.code}
              </span>
            </div>
            <RecordsView
              view={view}
              className={view === "list" ? "rounded-none border-0" : "p-4"}
              items={list}
              rowKey={(p) => p.id}
              titleLabel="Plan"
              title={(p) => p.name}
              fields={[
                {
                  label: "Admission",
                  numeric: true,
                  cell: (p) => formatMoney(p.admission, p.currency),
                },
                {
                  label: "Tuition",
                  numeric: true,
                  cell: (p) => formatMoney(p.tuition, p.currency),
                },
                {
                  label: "Exam",
                  numeric: true,
                  cell: (p) => formatMoney(p.exam, p.currency),
                },
                {
                  label: "Total",
                  numeric: true,
                  cell: (p) => (
                    <span className="font-semibold">
                      {formatMoney(planTotal(p), p.currency)}
                    </span>
                  ),
                },
                {
                  label: "Schedule",
                  cell: (p) => scheduleById(p.scheduleId).label,
                },
                {
                  label: "Late fee",
                  cell: (p) =>
                    `${formatMoney(p.lateFee, p.currency)} after ${p.graceDays} d`,
                },
                {
                  label: "Active",
                  cell: (p) => (
                    <Switch
                      checked={p.active}
                      onCheckedChange={() => toggle(p)}
                      disabled={!canEdit || saving}
                      aria-label={`${p.name} active`}
                    />
                  ),
                },
              ]}
              actions={
                canEdit
                  ? (p) => (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${p.name}`}
                          onClick={() => setDraft(p)}
                        >
                          <Pencil />
                        </Button>
                        <DeleteButton
                          size="icon"
                          what="fee plan"
                          name={p.name}
                          remove={() => deleteFeePlan({ id: p.id })}
                        />
                      </>
                    )
                  : undefined
              }
            />
          </Card>
        ))}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="sm:max-w-xl">
          {draft && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {draft.id ? `Edit ${draft.name}` : "New fee plan"}
                </DialogTitle>
                <DialogDescription>
                  {locked
                    ? "Invoices already use this plan, so only its name and active switch can change. Add a new plan for new prices."
                    : "Invoices are created from this plan when a student enrols."}
                </DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-3">
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="fp-course">Course</FieldLabel>
                  <Select
                    value={draft.courseId}
                    items={courseChoices.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, courseId: v })
                    }
                    disabled={!!draft.id}
                  >
                    <SelectTrigger id="fp-course" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {courseChoices.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="sm:col-span-3">
                  <FieldLabel htmlFor="fp-name">Plan name</FieldLabel>
                  <Input
                    id="fp-name"
                    placeholder="e.g. Standard"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                  />
                </Field>
                {(["admission", "tuition", "exam"] as const).map((k) => (
                  <Field key={k}>
                    <FieldLabel htmlFor={`fp-${k}`} className="capitalize">
                      {k === "exam" ? "Exam & registration" : k}
                    </FieldLabel>
                    <Input
                      id={`fp-${k}`}
                      inputMode="numeric"
                      value={draft[k] || ""}
                      disabled={locked}
                      onChange={(e) =>
                        setDraft({ ...draft, [k]: num(e.target.value) })
                      }
                    />
                  </Field>
                ))}
                <Field>
                  <FieldLabel htmlFor="fp-sched">Schedule</FieldLabel>
                  <Select
                    value={draft.scheduleId}
                    items={paymentSchedules.map((s) => ({
                      value: s.id,
                      label: s.label,
                    }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, scheduleId: v })
                    }
                    disabled={locked}
                  >
                    <SelectTrigger id="fp-sched" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {paymentSchedules.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="fp-late">Late fee</FieldLabel>
                  <Input
                    id="fp-late"
                    inputMode="numeric"
                    value={draft.lateFee || ""}
                    disabled={locked}
                    onChange={(e) =>
                      setDraft({ ...draft, lateFee: num(e.target.value) })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="fp-grace">Grace days</FieldLabel>
                  <Input
                    id="fp-grace"
                    inputMode="numeric"
                    value={draft.graceDays}
                    disabled={locked}
                    onChange={(e) =>
                      setDraft({ ...draft, graceDays: num(e.target.value) })
                    }
                  />
                  <FieldDescription>
                    Late fee added once after this.
                  </FieldDescription>
                </Field>
                {planTotal(draft) > 0 && (
                  <div className="rounded-lg border bg-muted/40 p-3 text-xs sm:col-span-3">
                    <p className="mb-1.5 font-medium">
                      Total {formatMoney(planTotal(draft), draft.currency)} —
                      example for a batch starting today
                    </p>
                    <ul className="grid gap-1">
                      {preview.map((r) => (
                        <li
                          key={r.label}
                          className="flex justify-between gap-2"
                        >
                          <span className="text-muted-foreground">
                            {r.label} · {formatDate(r.due)}
                          </span>
                          <span className="tabular-nums">
                            {formatMoney(r.amount, draft.currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button disabled={!valid || saving} onClick={save}>
                  Save plan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
