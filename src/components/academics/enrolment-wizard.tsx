"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Search,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PersonCell } from "@/components/shared/person-cell"
import { Stepper } from "@/components/shared/stepper"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  batches,
  courseById,
  courses,
  intakeById,
  programmeOf,
  totalFee,
} from "@/lib/mock/academics"
import type { FeePlan } from "@/lib/mock/finance"
import {
  buildInstalments,
  isoFromLabel,
  paymentSchedules,
  planTotal,
} from "@/lib/finance-rules"
import { studentsInBatch } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { useTenant } from "@/components/layout/tenant-provider"

const STEPS = ["Student", "Course", "Batch", "Fee plan", "Review"]

const discounts = [
  { value: 0, label: "No discount" },
  { value: 0.1, label: "Sibling discount 10%" },
  { value: 0.2, label: "Merit scholarship 20%" },
  { value: 0.5, label: "Need-based 50% (needs approval)" },
]

type StudentRef = { id: string; name: string; sub: string }

function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-xl border p-4 text-left transition-colors hover:bg-accent/50",
        selected &&
          "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
      )}
    >
      {children}
    </button>
  )
}

export function EnrolmentWizard({
  students,
  feePlans,
  invoiceNumber,
}: {
  students: StudentRef[]
  feePlans: FeePlan[]
  invoiceNumber: string
}) {
  const plansForCourse = (courseId: string) =>
    feePlans.filter((p) => p.courseId === courseId && p.active)
  const router = useRouter()
  const [step, setStep] = useState(0)
  const homeCurrency = useTenant().settings.currency
  const [query, setQuery] = useState("")
  const [studentId, setStudentId] = useState<string | null>(null)
  const [courseId, setCourseId] = useState<string | null>(null)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [discount, setDiscount] = useState(0)
  const [planId, setPlanId] = useState("4")
  const [feePlanId, setFeePlanId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return students
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q),
      )
      .slice(0, 8)
  }, [query, students])

  const student = students.find((s) => s.id === studentId)
  const course = courseId ? courseById(courseId) : null
  const batch = batches.find((b) => b.id === batchId)
  const coursePlans = course ? plansForCourse(course.id) : []
  const feePlan =
    coursePlans.find((p) => p.id === feePlanId) ?? coursePlans[0] ?? null
  const currency = feePlan?.currency ?? homeCurrency
  const money = (n: number) => formatMoney(n, currency)
  const gross = feePlan ? planTotal(feePlan) : 0
  const unit = currency === "PKR" ? 1000 : 10
  const discountAmount = Math.round((gross * discount) / unit) * unit
  const net = gross - discountAmount
  const instalments = batch
    ? buildInstalments(net, planId, isoFromLabel(batch.start), currency)
    : []

  const canNext = [!!studentId, !!courseId, !!batchId, true, true][step]

  async function confirm() {
    setSaving(true)
    await new Promise((r) => setTimeout(r, 700)) // stands in for the API call
    toast.success(`${student!.name} enrolled in ${batch!.code}`, {
      description: `Invoice ${invoiceNumber} for ${money(net)} created with ${instalments.length} instalment(s)${discount >= 0.5 ? " as a draft until the discount is approved" : ""}. (Demo)`,
    })
    router.push("/admin/enrolments")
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
              <div className="grid gap-2 sm:grid-cols-2">
                {matches.map((s) => (
                  <Choice
                    key={s.id}
                    selected={studentId === s.id}
                    onClick={() => setStudentId(s.id)}
                  >
                    <PersonCell name={s.name} sub={`${s.id} · ${s.sub}`} />
                  </Choice>
                ))}
                {!matches.length && (
                  <p className="text-sm text-muted-foreground">
                    No students match “{query}”.
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {courses
                .filter((c) => c.status === "Active")
                .map((c) => (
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
                      Level {programmeOf(c.id).level}
                    </p>
                    <p className="font-medium">{c.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {formatMoney(totalFee(c))}
                      {plansForCourse(c.id).length > 1 &&
                        ` · ${plansForCourse(c.id).length} fee plans`}
                    </p>
                  </Choice>
                ))}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {batches
                .filter(
                  (b) => b.courseId === courseId && b.status !== "Completed",
                )
                .map((b) => {
                  const taken = studentsInBatch(b.id).length
                  const full = taken >= b.capacity
                  return (
                    <Choice
                      key={b.id}
                      selected={batchId === b.id}
                      onClick={() => !full && setBatchId(b.id)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium">{b.code}</p>
                        <StatusBadge
                          status={
                            full ? "Full" : `${b.capacity - taken} seats left`
                          }
                          tone={full ? "danger" : "success"}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {intakeById(b.intakeId).name} · {b.mode} · starts{" "}
                        {b.start}
                      </p>
                    </Choice>
                  )
                })}
              {batches.filter(
                (b) => b.courseId === courseId && b.status !== "Completed",
              ).length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No open batches for this course. Create one under Intakes &
                  batches.
                </p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="grid gap-2">
                <p className="text-sm font-medium">Discount or scholarship</p>
                {discounts.map((d) => (
                  <Choice
                    key={d.value}
                    selected={discount === d.value}
                    onClick={() => setDiscount(d.value)}
                  >
                    <p className="text-sm font-medium">{d.label}</p>
                  </Choice>
                ))}
              </div>
              <div className="grid content-start gap-2">
                {coursePlans.length > 1 && (
                  <>
                    <p className="text-sm font-medium">Fee plan</p>
                    {coursePlans.map((p) => (
                      <Choice
                        key={p.id}
                        selected={feePlan?.id === p.id}
                        onClick={() => {
                          setFeePlanId(p.id)
                          setPlanId(p.scheduleId)
                        }}
                      >
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {formatMoney(planTotal(p), p.currency)}
                        </p>
                      </Choice>
                    ))}
                  </>
                )}
                <p className="text-sm font-medium">Payment schedule</p>
                {paymentSchedules.map((p) => (
                  <Choice
                    key={p.id}
                    selected={planId === p.id}
                    onClick={() => setPlanId(p.id)}
                  >
                    <p className="text-sm font-medium">{p.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.steps.map((s) => `${s.share * 100}%`).join(" · ")}
                    </p>
                  </Choice>
                ))}
              </div>
            </div>
          )}

          {step === 4 && course && batch && student && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="grid content-start gap-3 text-sm">
                <p className="font-semibold">Enrolment</p>
                <div className="rounded-xl border p-4">
                  <PersonCell name={student.name} sub={student.id} />
                  <dl className="mt-4 grid gap-2">
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Course</dt>
                      <dd className="text-right">{course.name}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Batch</dt>
                      <dd>{batch.code}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Intake</dt>
                      <dd>{intakeById(batch.intakeId).name}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Starts</dt>
                      <dd>{batch.start}</dd>
                    </div>
                  </dl>
                </div>
                {discount >= 0.5 && (
                  <p className="rounded-lg bg-warning/10 p-3 text-xs text-warning">
                    This discount needs Admin approval; the invoice stays as a
                    draft until approved.
                  </p>
                )}
              </div>
              <div className="grid content-start gap-3 text-sm">
                <p className="font-semibold">Invoice preview</p>
                <div className="rounded-xl border p-4">
                  <dl className="grid gap-2">
                    <div className="flex justify-between">
                      <dt>Admission</dt>
                      <dd className="tabular-nums">
                        {money(feePlan?.admission ?? 0)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Tuition</dt>
                      <dd className="tabular-nums">
                        {money(feePlan?.tuition ?? 0)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Exam & registration</dt>
                      <dd className="tabular-nums">
                        {money(feePlan?.exam ?? 0)}
                      </dd>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-success">
                        <dt>Discount</dt>
                        <dd className="tabular-nums">
                          −{money(discountAmount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      <dt>Total</dt>
                      <dd className="tabular-nums">{money(net)}</dd>
                    </div>
                  </dl>
                  <ul className="mt-4 grid gap-1.5 border-t pt-3">
                    {instalments.map((i) => (
                      <li
                        key={i.label}
                        className="flex justify-between text-xs"
                      >
                        <span className="text-muted-foreground">
                          {i.label} · {formatDate(i.due)}
                        </span>
                        <span className="tabular-nums">{money(i.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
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
          <Button disabled={!canNext} onClick={() => setStep((s) => s + 1)}>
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
