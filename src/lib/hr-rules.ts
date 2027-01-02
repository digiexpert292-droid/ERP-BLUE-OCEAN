import { addDays, formatDate, weekdayIndex } from "@/lib/time"

// Pure HR rules and types, safe to import in client components (no data).

/** The working day staff attendance is measured against (Settings › Institute). */
export type OfficeHours = { start: string; end: string; graceMinutes: number }

/** Used until the institute sets its own office hours. */
export const DEFAULT_OFFICE: OfficeHours = {
  start: "09:00",
  end: "17:00",
  graceMinutes: 15,
}

/** Monthly teaching load counted in full-time salaries; extra hours are paid on top. */
export const TEACHING_LOAD = 60

/** Monday–Saturday days between two dates (inclusive), skipping the given holidays. */
export function countWorkingDays(from: string, to: string, holidays: string[]) {
  const off = new Set(holidays)
  let n = 0
  for (let d = from; d <= to; d = addDays(d, 1))
    if (weekdayIndex(d) !== 6 && !off.has(d)) n++
  return n
}

// ---------- People ----------

export type PayBasis = "Monthly" | "Hourly"

/** A staff member or trainer with a login; `id` is their user id. */
export type Employee = {
  id: string
  name: string
  kind: "Staff" | "Trainer"
  designation: string
  department: string
  payBasis: PayBasis
  salary?: number
  rate?: number
  allowances: number
  /** ISO date. */
  joined: string
  /** Last working day of someone who has left, when HR entered one. */
  left?: string
  /** End date of the contract in force, if it has one. */
  contractEnd?: string
  /** Pay comes from a contract, not from the staff or trainer record. */
  hasContract: boolean
  status: string
  /** Salary account, or "" when not on file. */
  bank: string
  /** Staff or trainer record id, for profile links. */
  recordId: string
  href: string
}

// ---------- Leave ----------

export type LeaveType = "Annual" | "Casual" | "Sick" | "Unpaid"
export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled"
export type PaidLeaveType = Exclude<LeaveType, "Unpaid">

/** Default yearly entitlement when a contract sets none. */
export const leavePolicy: Record<PaidLeaveType, number> = {
  Annual: 18,
  Casual: 10,
  Sick: 8,
}

export const LEAVE_TYPES: LeaveType[] = ["Annual", "Casual", "Sick", "Unpaid"]

/** A contract's stored `{ annual, casual, sick }`, falling back to the defaults. */
export function policyFrom(json: unknown): Record<PaidLeaveType, number> {
  const p = (json ?? {}) as Record<string, unknown>
  const pick = (k: string, d: number) =>
    typeof p[k] === "number" && (p[k] as number) >= 0 ? (p[k] as number) : d
  return {
    Annual: pick("annual", leavePolicy.Annual),
    Casual: pick("casual", leavePolicy.Casual),
    Sick: pick("sick", leavePolicy.Sick),
  }
}

// ---------- Staff attendance ----------

export type StaffMark =
  "Present" | "Late" | "Half day" | "Absent" | "On leave" | "Holiday"

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

/** Minutes after the office start. */
export const lateBy = (checkIn: string, office: OfficeHours) =>
  Math.max(0, minutesOf(checkIn) - minutesOf(office.start))

/** A check-in counts as late after the grace period. */
export const isLate = (checkIn: string, office: OfficeHours) =>
  lateBy(checkIn, office) > office.graceMinutes

/** Marks that mean the person was not at work: no times are kept for them. */
export const NO_TIME_MARKS: StaffMark[] = ["Absent", "On leave", "Holiday"]

/** Hours between check-in and check-out, to one decimal. */
export const hoursBetween = (checkIn: string, checkOut: string) =>
  Math.round(((minutesOf(checkOut) - minutesOf(checkIn)) / 60) * 10) / 10

// ---------- Contracts ----------

export type ContractKind = "Permanent" | "Fixed term" | "Visiting"
export type ContractState = "Active" | "Ending soon" | "Expired" | "Not started"

export const contractState = (
  c: { end?: string },
  today: string,
): ContractState =>
  !c.end
    ? "Active"
    : c.end < today
      ? "Expired"
      : c.end <= addDays(today, 90)
        ? "Ending soon"
        : "Active"

// ---------- Payroll ----------

export type PayrollStatus = "Draft" | "Approved" | "Paid"

export type PayLine = {
  label: string
  amount: number
  /** Stored payslips only, on a zero line: first paid day of a new joiner. */
  from?: string
  /** On the same line: last paid day of someone who left during the month. */
  to?: string
  /** Stored payslips only, on a zero line: days deducted for this month. */
  daysOff?: number
  /** A correction for an earlier, already paid month: which one, and how much. */
  forMonth?: string
  hours?: number
  days?: number
}

/**
 * What an already paid month still owes, either way: classes completed (or
 * unpaid days approved) after it was paid. Negative means the reverse.
 */
export type Arrear =
  | { month: string; hours: number; rate: number }
  | { month: string; days: number; dayRate: number }

export type Payslip = {
  number: string
  month: string
  employeeId: string
  payBasis: PayBasis
  hours?: number
  rate?: number
  earnings: PayLine[]
  deductions: PayLine[]
  gross: number
  tax: number
  net: number
  /** First paid day, when the person joined during this month. */
  from?: string
  /** Last paid day, when the person left during this month. */
  to?: string
  /** The account the payslip was made for; "" when none was on file. */
  bank?: string
  daysWorked?: number
  late?: number
}

/**
 * Simplified salaried income-tax slabs (yearly, PKR). To confirm with the
 * institute's tax adviser; shown read-only on Settings › Currencies.
 */
export const taxSlabs: [from: number, fixed: number, rate: number][] = [
  [0, 0, 0],
  [600_000, 0, 0.01],
  [1_200_000, 6_000, 0.11],
  [2_200_000, 116_000, 0.23],
  [3_200_000, 346_000, 0.3],
  [4_100_000, 616_000, 0.35],
]
export const VISITING_WHT = 0.1

export function monthlyTax(gross: number, basis: PayBasis) {
  if (basis === "Hourly") return Math.round(gross * VISITING_WHT)
  const yearly = gross * 12
  const [from, fixed, rate] =
    [...taxSlabs].reverse().find(([f]) => yearly > f) ?? taxSlabs[0]!
  return Math.round((fixed + (yearly - from) * rate) / 12)
}

/** Working days a monthly salary is divided by for unpaid leave. */
export const SALARY_DAYS = 26

const money = (n: number) => n.toLocaleString("en-US")

const shortDay = (d: string) =>
  formatDate(d, { day: "numeric", month: "short" })

/** The basic salary line; for part of a month it says which days count. */
export const basicLabel = (from?: string, to?: string) => {
  const part = [from && `from ${shortDay(from)}`, to && `until ${shortDay(to)}`]
    .filter(Boolean)
    .join(" ")
  return part ? `Basic salary (${part})` : "Basic salary"
}

/**
 * The part of a month's salary someone has earned: working days (Mon–Sat)
 * from joining until their last day, over all working days of the month.
 */
export function joiningShare(
  month: string,
  joined: string,
  lastDay?: string,
): number {
  const first = monthStart(month)
  const last = monthEnd(month)
  const from = joined > first ? joined : first
  const to = lastDay && lastDay < last ? lastDay : last
  if (from === first && to === last) return 1
  return countWorkingDays(from, to, []) / countWorkingDays(first, last, [])
}

/**
 * One month's pay for one person, in whole rupees. Income tax is on what is
 * left after unpaid leave and absent days, so pay never goes below zero.
 */
export function buildPayslip(p: {
  payBasis: PayBasis
  salary?: number
  rate?: number
  allowances: number
  hours: number
  isTrainer: boolean
  unpaidDays: number
  /** Days marked absent; a half day counts 0.5. */
  absentDays?: number
  /** Corrections for earlier months that are already paid. */
  arrears?: Arrear[]
  /** Part of the month earned (see `joiningShare`); the whole month by default. */
  share?: number
  /** First paid day, when they joined during the month. */
  from?: string
  /** Last paid day, when they left during the month. */
  to?: string
  /** Days they should have worked; on unpaid leave for all of them, no salary is due. */
  workingDays?: number
}): {
  earnings: PayLine[]
  deductions: PayLine[]
  gross: number
  tax: number
  net: number
} {
  const earnings: PayLine[] = []
  const deductions: PayLine[] = []
  const rate = p.rate ?? 0
  const share = p.share ?? 1
  const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`
  if (p.payBasis === "Hourly") {
    earnings.push({
      label: `Teaching ${p.hours} h × ${money(rate)}`,
      amount: Math.round(p.hours * rate),
    })
  } else {
    const salary = p.salary ?? 0
    const basic = Math.round(salary * share)
    earnings.push({ label: basicLabel(p.from, p.to), amount: basic })
    const allowances = Math.round(p.allowances * share)
    if (allowances > 0)
      earnings.push({ label: "Allowances", amount: allowances })
    const extra = p.isTrainer
      ? Math.round((p.hours - TEACHING_LOAD) * 10) / 10
      : 0
    if (extra > 0 && rate > 0)
      earnings.push({
        label: `Extra teaching ${extra} h × ${money(rate)}`,
        amount: Math.round(extra * rate),
      })
    const absentDays = p.absentDays ?? 0
    const off = p.unpaidDays + absentDays
    if (off > 0) {
      const whole =
        off >= (p.workingDays ?? Infinity)
          ? basic
          : Math.min(basic, Math.round((salary / SALARY_DAYS) * off))
      const unpaid = absentDays
        ? Math.round((whole * p.unpaidDays) / off)
        : whole
      if (p.unpaidDays > 0)
        deductions.push({
          label: `Unpaid leave ${plural(p.unpaidDays)}`,
          amount: unpaid,
        })
      if (absentDays > 0)
        deductions.push({
          label: `Absent ${plural(absentDays)}`,
          amount: whole - unpaid,
        })
    }
  }
  const monthLabel = (m: string) =>
    formatDate(monthStart(m), { month: "long", year: "numeric" })
  const sum = (lines: PayLine[]) => lines.reduce((n, l) => n + l.amount, 0)
  // What is owed to the person first, so that it can cover what they owe.
  for (const a of p.arrears ?? []) {
    if ("hours" in a && a.hours > 0)
      earnings.push({
        label: `${monthLabel(a.month)}: ${a.hours} h more × ${money(a.rate)}`,
        amount: Math.round(a.hours * a.rate),
        forMonth: a.month,
        hours: a.hours,
      })
    if ("days" in a && a.days < 0)
      earnings.push({
        label: `${monthLabel(a.month)}: ${plural(-a.days)} paid back`,
        amount: Math.round(-a.days * a.dayRate),
        forMonth: a.month,
        days: a.days,
      })
  }
  for (const a of p.arrears ?? []) {
    const left = sum(earnings) - sum(deductions)
    if ("hours" in a && a.hours < 0) {
      // Never below zero: what doesn't fit waits for the next month.
      const hours = Math.min(-a.hours, Math.floor((left / a.rate) * 10) / 10)
      if (hours > 0)
        deductions.push({
          label: `${monthLabel(a.month)}: ${hours} h paid too much`,
          amount: Math.round(hours * a.rate),
          forMonth: a.month,
          hours: -hours,
        })
    }
    if ("days" in a && a.days > 0) {
      const days = Math.min(a.days, Math.floor((left / a.dayRate) * 2) / 2)
      if (days > 0)
        deductions.push({
          label: `${monthLabel(a.month)}: unpaid or absent ${plural(days)}`,
          amount: Math.min(left, Math.round(days * a.dayRate)),
          forMonth: a.month,
          days,
        })
    }
  }
  const gross = sum(earnings)
  const tax = monthlyTax(gross - sum(deductions), p.payBasis)
  deductions.unshift({
    label: p.payBasis === "Hourly" ? "Withholding tax (10%)" : "Income tax",
    amount: tax,
  })
  const net = gross - deductions.reduce((n, l) => n + l.amount, 0)
  return { earnings, deductions, gross, tax, net }
}

/** "2026-10" → "2026-10-01". */
export const monthStart = (month: string) => `${month}-01`

/** Last day of a "YYYY-MM" month. */
export function monthEnd(month: string) {
  const [y, m] = month.split("-").map(Number) as [number, number]
  const next =
    m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`
  return addDays(next, -1)
}

/** One saved contract, as the edit form needs it. */
export type ContractTerms = {
  id: string
  kind: ContractKind
  designation: string
  start: string
  end?: string
  payBasis: PayBasis
  salary?: number
  rate?: number
  allowances: number
  noticeDays: number
  leave: Record<PaidLeaveType, number>
  bankAccount: string
  fileKey?: string
  /** "In force" for the one payroll uses now. */
  use: "In force" | "Later" | "Past"
}

/** A person's contract in force (or none yet), for the contracts screen. */
export type ContractRow = {
  userId: string
  name: string
  designation: string
  href: string
  personKind: "Staff" | "Trainer"
  kind: ContractKind | null
  start?: string
  end?: string
  payBasis: PayBasis
  salary?: number
  rate?: number
  allowances: number
  noticeDays: number
  leave: Record<PaidLeaveType, number>
  bankAccount: string
  /** Stored file key of the signed copy. */
  fileKey?: string
  state: ContractState | "No contract"
  /** Every saved contract, newest start first. */
  history: ContractTerms[]
  /** Saved terms that start later; payroll uses them from then. */
  next?: { start: string; payBasis: PayBasis; salary?: number; rate?: number }
}

// ---------- Onboarding & appraisals ----------

/** What a new person needs before HR is done with them, in order. */
export const onboardingSteps = [
  "Login active",
  "Contract",
  "Signed copy",
  "Salary account",
  "Documents",
] as const

export type OnboardingStep = (typeof onboardingSteps)[number]

/** The five things every yearly appraisal rates, 1 (poor) to 5 (excellent). */
export const appraisalCriteria = [
  "Quality of work",
  "Punctuality & attendance",
  "Teamwork",
  "Communication",
  "Initiative",
] as const

/** The appraisal year (July–June, like the financial year), e.g. "2026-27". */
export function appraisalYear(today: string): string {
  const y = Number(today.slice(0, 4))
  const start = Number(today.slice(5, 7)) >= 7 ? y : y - 1
  return `${start}-${String(start + 1).slice(2)}`
}

/** The average of the ratings to one decimal, or null with none given. */
export function appraisalScore(ratings: number[]): number | null {
  if (!ratings.length) return null
  return (
    Math.round((ratings.reduce((a, r) => a + r, 0) / ratings.length) * 10) / 10
  )
}

// ---------- Recruitment ----------

/** An applicant's stages, in order; Hired and Rejected are final. */
export const applicantStages = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Offer",
  "Hired",
  "Rejected",
] as const

export type ApplicantStage = (typeof applicantStages)[number]

/** The stage after this one on the way to Hired, or null at a final stage. */
export function nextStage(stage: ApplicantStage): ApplicantStage | null {
  if (stage === "Hired" || stage === "Rejected") return null
  return applicantStages[applicantStages.indexOf(stage) + 1]!
}

/** Why an applicant can't move from one stage to another, or null if they can. */
export function stageError(
  from: ApplicantStage,
  to: ApplicantStage,
): string | null {
  if (from === "Hired" || from === "Rejected")
    return `This applicant is already ${from.toLowerCase()}.`
  if (to === "Rejected" || to === nextStage(from)) return null
  return `Move the applicant one stage at a time: next is ${nextStage(from)}.`
}
