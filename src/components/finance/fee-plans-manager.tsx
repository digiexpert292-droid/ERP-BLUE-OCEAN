"use client"

import { useState } from "react"
import Link from "next/link"
import { Pencil, Plus } from "lucide-react"
import { toast } from "sonner"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/shared/status-badge"
import type { FeePlan } from "@/lib/mock/finance"
import {
  buildInstalments,
  paymentSchedules,
  planTotal,
  scheduleById,
} from "@/lib/finance-rules"
import { formatMoney, type Currency } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"
import { useTenant } from "@/components/layout/tenant-provider"

const currencies: Currency[] = ["PKR", "SAR", "EUR"]
const ALL = "All currencies"

type CourseRef = { id: string; code: string; name: string }

const blank = (courseId: string, currency: Currency): FeePlan => ({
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
})

export function FeePlansManager({
  initial,
  courses,
}: {
  initial: FeePlan[]
  courses: CourseRef[]
}) {
  const [plans, setPlans] = useState(initial)
  const homeCurrency = useTenant().settings.currency
  const [currency, setCurrency] = useState<string>(ALL)
  const [draft, setDraft] = useState<FeePlan | null>(null)

  const shown = plans.filter((p) => currency === ALL || p.currency === currency)
  const byCourse = courses
    .map((c) => ({
      course: c,
      plans: shown.filter((p) => p.courseId === c.id),
    }))
    .filter((g) => g.plans.length)

  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0
  const valid = !!draft && draft.name.trim().length > 2 && planTotal(draft) > 0
  const preview = draft
    ? buildInstalments(
        planTotal(draft),
        draft.scheduleId,
        TODAY,
        draft.currency,
      )
    : []

  function save() {
    if (!draft) return
    if (draft.id) {
      setPlans((list) => list.map((p) => (p.id === draft.id ? draft : p)))
      toast.success(`${draft.name} updated`, {
        description:
          "Applies to new invoices only; existing invoices keep their amounts. (Demo)",
      })
    } else {
      const course = courses.find((c) => c.id === draft.courseId)!
      const id = `FP-${course.code}-${draft.currency}-${plans.length + 1}`
      setPlans((list) => [...list, { ...draft, id }])
      toast.success(`Fee plan added for ${course.code}`)
    }
    setDraft(null)
  }

  function toggle(p: FeePlan) {
    setPlans((list) =>
      list.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)),
    )
    toast(
      `${p.name} ${p.active ? "hidden from new enrolments" : "active again"}`,
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Select
          value={currency}
          items={[ALL, ...currencies].map((c) => ({ value: c, label: c }))}
          onValueChange={(v) => v && setCurrency(v)}
        >
          <SelectTrigger className="w-44" aria-label="Currency">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[ALL, ...currencies].map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setDraft(blank(courses[0]!.id, homeCurrency))}>
          <Plus /> Add fee plan
        </Button>
      </div>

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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Admission</TableHead>
                  <TableHead className="text-right">Tuition</TableHead>
                  <TableHead className="text-right">Exam</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Late fee</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((p) => {
                  const m = (n: number) => formatMoney(n, p.currency)
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="font-medium">{p.name}</p>
                        <StatusBadge status={p.currency} tone="info" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m(p.admission)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m(p.tuition)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m(p.exam)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {m(planTotal(p))}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {scheduleById(p.scheduleId).label}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {m(p.lateFee)} after {p.graceDays} d
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={p.active}
                          onCheckedChange={() => toggle(p)}
                          aria-label={`${p.name} active`}
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${p.name}`}
                          onClick={() => setDraft(p)}
                        >
                          <Pencil />
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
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
                  Invoices are created from this plan when a student enrols.
                </DialogDescription>
              </DialogHeader>
              <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-3">
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="fp-course">Course</FieldLabel>
                  <Select
                    value={draft.courseId}
                    items={courses.map((c) => ({ value: c.id, label: c.name }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, courseId: v })
                    }
                    disabled={!!draft.id}
                  >
                    <SelectTrigger id="fp-course" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="fp-cur">Currency</FieldLabel>
                  <Select
                    value={draft.currency}
                    items={currencies.map((c) => ({ value: c, label: c }))}
                    onValueChange={(v) =>
                      v && setDraft({ ...draft, currency: v as Currency })
                    }
                    disabled={!!draft.id}
                  >
                    <SelectTrigger id="fp-cur" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="sm:col-span-3">
                  <FieldLabel htmlFor="fp-name">Plan name</FieldLabel>
                  <Input
                    id="fp-name"
                    placeholder="e.g. Online (UAE)"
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
                <Button disabled={!valid} onClick={save}>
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
