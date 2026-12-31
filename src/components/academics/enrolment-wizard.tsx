"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  Search,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PersonCell } from "@/components/shared/person-cell"
import { Stepper } from "@/components/shared/stepper"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  buildInstalments,
  spreadReduction,
  paymentSchedules,
  scheduleById,
  scheduleStart,
} from "@/lib/finance-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { enrolStudent } from "@/server/modules/enrolments/actions"
import { studentPolicyDiscounts } from "@/server/modules/fees/actions"
import type { PolicyDiscount } from "@/server/modules/fees/scholarships"
import type { EnrolmentChoices } from "@/server/modules/enrolments/enrolments"

/** Students drawn at once; the rest are found by searching. */
const MAX_SHOWN = 50

const STEPS = ["Student", "Course", "Batch", "Fee plan", "Review"]

function Choice({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-60",
        selected &&
          "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
      )}
    >
      {children}
    </button>
  )
}

export function EnrolmentWizard({
  choices,
  studentId: chosen,
  batchId: chosenBatch,
}: {
  choices: EnrolmentChoices
  /** A student picked already (e.g. from the students list): starts at Course. */
  studentId?: string
  /** A batch picked already (e.g. from the batch page): course and batch are filled in. */
  batchId?: string
}) {
  const router = useRouter()
  const preset = choices.students.some((s) => s.id === chosen) ? chosen! : null
  const presetBatch = choices.batches.find((b) => b.id === chosenBatch) ?? null
  // Skip the steps already answered: student, then course and batch.
  const [step, setStep] = useState(preset ? (presetBatch ? 3 : 1) : 0)
  const [query, setQuery] = useState("")
  const [studentId, setStudentId] = useState<string | null>(preset)
  const [courseId, setCourseId] = useState<string | null>(
    presetBatch?.courseId ?? null,
  )
  const [batchId, setBatchId] = useState<string | null>(presetBatch?.id ?? null)
  const [feePlanId, setFeePlanId] = useState<string | null>(null)
  const [scheduleId, setScheduleId] = useState("4")
  const [saving, setSaving] = useState(false)
  // Sibling and scholarship discounts, looked up when the Review step opens.
  const [policy, setPolicy] = useState<PolicyDiscount[]>([])
  const [loading, startLoading] = useTransition()

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return choices.students.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentNo.toLowerCase().includes(q),
    )
  }, [query, choices.students])
  const notEnrolled = choices.students.filter((s) => !s.batches.length).length

  const student = choices.students.find((s) => s.id === studentId)
  const course = choices.courses.find((c) => c.id === courseId)
  const courseBatches = choices.batches.filter((b) => b.courseId === courseId)
  const batch = courseBatches.find((b) => b.id === batchId)
  const coursePlans = choices.plans.filter((p) => p.courseId === courseId)
  const plan = coursePlans.find((p) => p.id === feePlanId)
  const canNext = [
    !!studentId,
    !!courseId,
    !!batchId,
    !coursePlans.length || !!plan,
    true,
  ][step]
  // Policy discounts as the server applies them: in order, never past the fee,
  // taken off the last instalments first.
  const discounts: { reason: string; amount: number }[] = []
  if (plan) {
    let left = plan.total
    for (const d of policy) {
      const wanted = d.percent
        ? Math.round((plan.total * d.percent) / 100)
        : (d.amount ?? 0)
      const amount = Math.min(wanted, left)
      if (amount > 0) discounts.push({ reason: d.reason, amount })
      left -= amount
    }
  }
  const off = discounts.reduce((n, d) => n + d.amount, 0)
  const base =
    plan && batch
      ? buildInstalments(
          plan.total,
          scheduleId,
          scheduleStart(batch.startIso, choices.today),
          plan.currency,
          batch.endIso,
        )
      : []
  const reduced = off
    ? spreadReduction(
        base.map((r, i) => ({
          seq: i + 1,
          label: r.label,
          dueOn: r.due,
          amount: r.amount,
          paid: 0,
          lateFee: 0,
          waived: false,
        })),
        off,
      )
    : []
  const instalments = base.map((r, i) => ({
    ...r,
    amount: reduced.find((c) => c.seq === i + 1)?.amount ?? r.amount,
  }))

  function next() {
    // A course with a single fee plan: pick it, so Next is never a dead end.
    if (step === 2 && !plan && coursePlans.length === 1) {
      setFeePlanId(coursePlans[0]!.id)
      setScheduleId(coursePlans[0]!.scheduleId)
    }
    // Entering Review with a plan: fetch the student's standing discounts first.
    if (step === 3 && plan && studentId)
      return startLoading(async () => {
        try {
          setPolicy(await studentPolicyDiscounts(studentId))
        } catch {
          setPolicy([])
        }
        setStep(4)
      })
    setStep((s) => s + 1)
  }

  async function confirm() {
    if (!studentId || !courseId || !batchId) return
    setSaving(true)
    const result = await enrolStudent({
      studentId,
      courseId,
      batchId,
      feePlanId: plan?.id ?? "",
      scheduleId: plan ? scheduleId : "",
    })
    setSaving(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    toast.success(`${student?.name} enrolled in ${result.data.batch}`, {
      description: result.data.invoice
        ? `Invoice ${result.data.invoice} created.`
        : undefined,
    })
    // Pages are kept alive between visits: start the next enrolment blank.
    setStep(0)
    setQuery("")
    setStudentId(null)
    setCourseId(null)
    setBatchId(null)
    setFeePlanId(null)
    setScheduleId("4")
    setPolicy([])
    router.push("/admin/enrolments")
    router.refresh()
  }

  return (
    <>
      <Stepper steps={STEPS} current={step} />
      <Card className="gap-0 py-0">
        <CardContent className="p-5 sm:p-6">
          {step === 0 && (
            <div className="grid gap-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by name or student ID"
                    className="pl-8"
                    aria-label="Search students"
                  />
                </div>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/admin/students/new" />}
                >
                  <UserPlus /> New student
                </Button>
              </div>
              {matches.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {matches.length > MAX_SHOWN
                    ? `Showing ${MAX_SHOWN} of ${matches.length} students. Search to find the others.`
                    : `${matches.length} student${matches.length === 1 ? "" : "s"}`}
                  {!query.trim() &&
                    notEnrolled > 0 &&
                    ` · ${notEnrolled} not enrolled yet, shown first`}
                </p>
              )}
              <div className="grid max-h-[28rem] grid-cols-1 gap-2 overflow-y-auto p-0.5 sm:grid-cols-2">
                {matches.slice(0, MAX_SHOWN).map((s) => {
                  const inBatch = s.batches.some((b) => b.id === batchId)
                  return (
                    <Choice
                      key={s.id}
                      selected={studentId === s.id}
                      disabled={inBatch}
                      onClick={() => setStudentId(s.id)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <PersonCell
                          name={s.name}
                          sub={[s.studentNo, s.batches[0]?.code]
                            .filter(Boolean)
                            .join(" · ")}
                        />
                        {inBatch ? (
                          <StatusBadge
                            status="Already in this batch"
                            tone="neutral"
                          />
                        ) : (
                          !s.batches.length && (
                            <StatusBadge status="Not enrolled" tone="info" />
                          )
                        )}
                      </div>
                    </Choice>
                  )
                })}
                {!matches.length && (
                  <p className="text-sm text-muted-foreground">
                    {choices.students.length
                      ? `No students match “${query}”.`
                      : "No students yet. Add one first."}
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {choices.courses.map((c) => (
                <Choice
                  key={c.id}
                  selected={courseId === c.id}
                  onClick={() => {
                    setCourseId(c.id)
                    setBatchId(null)
                    setFeePlanId(null)
                  }}
                >
                  <p className="text-xs font-semibold text-ocean-500 dark:text-wave-400">
                    Level {c.level}
                  </p>
                  <p className="font-medium">{c.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.batches} open batch{c.batches === 1 ? "" : "es"}
                  </p>
                </Choice>
              ))}
              {!choices.courses.length && (
                <p className="text-sm text-muted-foreground">
                  No course has an open batch. Create one under Intakes &
                  batches.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {courseBatches.map((b) => {
                const full = b.seatsLeft === 0
                return (
                  <Choice
                    key={b.id}
                    selected={batchId === b.id}
                    disabled={full}
                    onClick={() => setBatchId(b.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">{b.code}</p>
                      <StatusBadge
                        status={full ? "Full" : `${b.seatsLeft} seats left`}
                        tone={full ? "danger" : "success"}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {b.detail} · starts {b.start}
                    </p>
                  </Choice>
                )
              })}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-4">
              {coursePlans.length ? (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {coursePlans.map((p) => (
                      <Choice
                        key={p.id}
                        selected={feePlanId === p.id}
                        onClick={() => {
                          setFeePlanId(p.id)
                          setScheduleId(p.scheduleId)
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium">{p.name}</p>
                          <StatusBadge status={p.currency} tone="info" />
                        </div>
                        <p className="mt-1 text-sm tabular-nums">
                          {formatMoney(p.total, p.currency)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {scheduleById(p.scheduleId).label} by default
                        </p>
                      </Choice>
                    ))}
                  </div>
                  {!plan && (
                    <p className="flex gap-2 text-sm text-muted-foreground">
                      <Info className="mt-0.5 size-4 shrink-0" />
                      Every enrolment in this course needs a fee plan. Choose
                      one to continue.
                    </p>
                  )}
                  {plan && (
                    <div className="grid max-w-xs gap-1.5 text-sm">
                      <label htmlFor="enrol-schedule" className="font-medium">
                        Payment schedule
                      </label>
                      <Select
                        value={scheduleId}
                        items={paymentSchedules.map((s) => ({
                          value: s.id,
                          label: s.label,
                        }))}
                        onValueChange={(v) => v && setScheduleId(v)}
                      >
                        <SelectTrigger id="enrol-schedule" className="w-full">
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
                    </div>
                  )}
                </>
              ) : (
                <p className="flex gap-2 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  This course has no active fee plan, so the enrolment is saved
                  without an invoice. Add one under Finance › Fee plans.
                </p>
              )}
            </div>
          )}

          {step === 4 && student && course && batch && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid content-start gap-3 text-sm">
                <p className="font-semibold">Enrolment</p>
                <div className="rounded-xl border p-4">
                  <PersonCell name={student.name} sub={student.studentNo} />
                  <dl className="mt-4 grid gap-2">
                    {[
                      ["Course", course.name],
                      ["Batch", batch.code],
                      ["Intake & mode", batch.detail],
                      ["Starts", batch.start],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="text-right">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
              <div className="grid content-start gap-3 text-sm">
                <p className="font-semibold">Fees</p>
                {plan ? (
                  <div className="rounded-xl border p-4">
                    <div className="flex justify-between gap-4">
                      <span className="font-medium">{plan.name}</span>
                      <span className="font-semibold tabular-nums">
                        {formatMoney(plan.total, plan.currency)}
                      </span>
                    </div>
                    {discounts.length > 0 && (
                      <ul className="mt-2 grid gap-1 text-success">
                        {discounts.map((d) => (
                          <li
                            key={d.reason}
                            className="flex justify-between gap-2"
                          >
                            <span>{d.reason}</span>
                            <span className="tabular-nums">
                              −{formatMoney(d.amount, plan.currency)}
                            </span>
                          </li>
                        ))}
                        <li className="flex justify-between gap-2 font-semibold text-foreground">
                          <span>To pay</span>
                          <span className="tabular-nums">
                            {formatMoney(plan.total - off, plan.currency)}
                          </span>
                        </li>
                      </ul>
                    )}
                    <ul className="mt-3 grid gap-1.5">
                      {instalments.map((i) => (
                        <li
                          key={i.label}
                          className="flex justify-between gap-2"
                        >
                          <span className="text-muted-foreground">
                            {i.label} · {formatDate(i.due)}
                          </span>
                          <span className="tabular-nums">
                            {formatMoney(i.amount, plan.currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted-foreground">
                      The invoice is created with the enrolment, which shows as
                      &ldquo;Awaiting payment&rdquo; until the first payment.
                    </p>
                  </div>
                ) : (
                  <p className="flex gap-2 rounded-xl bg-muted/60 p-4 text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    No invoice: this course has no active fee plan.
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-4 flex justify-between gap-2">
        {step === 0 ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/enrolments" />}
          >
            Cancel
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft /> Back
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button disabled={!canNext || loading} onClick={next}>
            Next <ArrowRight />
          </Button>
        ) : (
          <Button onClick={confirm} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}{" "}
            Confirm enrolment
          </Button>
        )}
      </div>
    </>
  )
}
