import { holidays } from "@/lib/mock/calendar"
import { OFFICE, TEACHING_LOAD, countWorkingDays } from "@/lib/hr-rules"
import { addMonths, isoFromLabel, monthlyTotals } from "@/lib/mock/finance"
import { staff, trainers } from "@/lib/mock/people"
import { TODAY, addDays, weekdayIndex } from "@/lib/time"

// HR & payroll sample data (plan module 14): staff attendance, leave, contracts, payroll.

export * from "@/lib/hr-rules"

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
}

/** "Aug 2024" → "2024-08-01". */
const monthStart = (label: string) => isoFromLabel(`1 ${label}`)

// ---------- People on the payroll ----------

export type PayBasis = "Monthly" | "Hourly"

export type Employee = {
  id: string
  name: string
  kind: "Staff" | "Trainer"
  designation: string
  department: string
  payBasis: PayBasis
  salary?: number
  rate?: number
  joined: string
  status: string
  bank: string
}

const banks = ["Meezan Bank", "HBL", "Bank Alfalah", "UBL"]

export const employees: Employee[] = [
  ...staff.map((s): Employee => ({
    id: s.id,
    name: s.name,
    kind: "Staff",
    designation: s.designation,
    department: s.department,
    payBasis: "Monthly",
    salary: s.salary,
    joined: monthStart(s.joined),
    status: s.status,
    bank: `${banks[hash(s.id) % 4]} •••• ${String(1000 + (hash(s.id) % 9000))}`,
  })),
  ...trainers.map((t): Employee => ({
    id: t.id,
    name: t.name,
    kind: "Trainer",
    designation: t.type === "Visiting" ? "Visiting trainer" : "Trainer",
    department: "Academics",
    payBasis: t.monthlySalary ? "Monthly" : "Hourly",
    salary: t.monthlySalary,
    rate: t.ratePerHour,
    joined: monthStart(t.joined),
    status: t.status,
    bank: `${banks[hash(t.id) % 4]} •••• ${String(1000 + (hash(t.id) % 9000))}`,
  })),
]
export const employeeById = (id: string) => employees.find((e) => e.id === id)

// ---------- Working days ----------

const holidaySet = new Set(holidays.map((h) => h.date))
/** Monday–Saturday, not a public holiday. */
export const isWorkingDay = (date: string) =>
  weekdayIndex(date) !== 6 && !holidaySet.has(date)

export const workingDaysBetween = (from: string, to: string) =>
  countWorkingDays(from, to, [...holidaySet])

// ---------- Leave ----------

export type LeaveType = "Annual" | "Casual" | "Sick" | "Unpaid"
export type LeaveStatus = "Pending" | "Approved" | "Rejected"

export const leavePolicy: Record<Exclude<LeaveType, "Unpaid">, number> = {
  Annual: 18,
  Casual: 10,
  Sick: 8,
}

export type LeaveRequest = {
  id: string
  employeeId: string
  type: LeaveType
  from: string
  to: string
  days: number
  reason: string
  cover?: string
  requested: string
  status: LeaveStatus
  decidedBy?: string
  note?: string
}

const leaveSeed: Omit<LeaveRequest, "id" | "days">[] = [
  {
    employeeId: "T-05",
    type: "Sick",
    from: "2026-10-26",
    to: "2026-11-02",
    reason: "Minor surgery and recovery (medical certificate attached)",
    cover: "Bilal Ahmed",
    requested: "2026-10-23",
    status: "Approved",
    decidedBy: "Dr. Saima Rauf",
  },
  {
    employeeId: "S-06",
    type: "Annual",
    from: "2026-10-22",
    to: "2026-10-31",
    reason: "Sister's wedding",
    requested: "2026-10-05",
    status: "Approved",
    decidedBy: "Ayesha Khan",
  },
  {
    employeeId: "T-01",
    type: "Annual",
    from: "2026-12-21",
    to: "2026-12-22",
    reason: "Travel",
    cover: "Bilal Ahmed",
    requested: "2026-10-27",
    status: "Pending",
  },
  {
    employeeId: "S-04",
    type: "Casual",
    from: "2026-11-03",
    to: "2026-11-03",
    reason: "Bank work for house loan",
    requested: "2026-10-28",
    status: "Pending",
  },
  {
    employeeId: "T-06",
    type: "Casual",
    from: "2026-11-12",
    to: "2026-11-13",
    reason: "Family event in Lahore",
    requested: "2026-10-26",
    status: "Pending",
  },
  {
    employeeId: "S-07",
    type: "Annual",
    from: "2026-11-09",
    to: "2026-11-14",
    reason: "Umrah",
    requested: "2026-10-20",
    status: "Rejected",
    decidedBy: "Ayesha Khan",
    note: "Exam week — server cover needed. Please pick dates after 20 Nov.",
  },
  {
    employeeId: "S-05",
    type: "Sick",
    from: "2026-10-15",
    to: "2026-10-16",
    reason: "Fever",
    requested: "2026-10-15",
    status: "Approved",
    decidedBy: "Kamran Yousaf",
  },
  {
    employeeId: "T-02",
    type: "Casual",
    from: "2026-09-29",
    to: "2026-09-29",
    reason: "Child's school meeting",
    cover: "Usman Tariq",
    requested: "2026-09-25",
    status: "Approved",
    decidedBy: "Dr. Saima Rauf",
  },
  {
    employeeId: "S-02",
    type: "Annual",
    from: "2026-08-10",
    to: "2026-08-15",
    reason: "Family holiday (Murree)",
    requested: "2026-07-20",
    status: "Approved",
    decidedBy: "Ayesha Khan",
  },
  {
    employeeId: "S-08",
    type: "Unpaid",
    from: "2026-10-12",
    to: "2026-10-13",
    reason: "Personal",
    requested: "2026-10-09",
    status: "Approved",
    decidedBy: "Ayesha Khan",
  },
  {
    employeeId: "T-01",
    type: "Sick",
    from: "2026-08-14",
    to: "2026-08-14",
    reason: "Fever",
    requested: "2026-08-14",
    status: "Approved",
    decidedBy: "Dr. Saima Rauf",
  },
  {
    employeeId: "S-03",
    type: "Casual",
    from: "2026-10-30",
    to: "2026-10-30",
    reason: "Attending a Pearson webinar from home",
    requested: "2026-10-28",
    status: "Pending",
  },
]

export const leaveRequests: LeaveRequest[] = leaveSeed
  .map((r, i) => ({
    ...r,
    id: `LV-${String(101 + i)}`,
    days: workingDaysBetween(r.from, r.to),
  }))
  .sort((a, b) => b.requested.localeCompare(a.requested))

export const leaveFor = (employeeId: string) =>
  leaveRequests.filter((l) => l.employeeId === employeeId)

/** Days taken (approved) and left this year, per leave type. */
export function leaveBalance(employeeId: string) {
  const taken = (type: LeaveType) =>
    leaveFor(employeeId)
      .filter((l) => l.type === type && l.status === "Approved")
      .reduce((n, l) => n + l.days, 0)
  return (Object.keys(leavePolicy) as (keyof typeof leavePolicy)[]).map(
    (type) => ({
      type,
      entitled: leavePolicy[type],
      taken: taken(type),
      left: leavePolicy[type] - taken(type),
    }),
  )
}

const onLeave = (employeeId: string, date: string) =>
  leaveRequests.find(
    (l) =>
      l.employeeId === employeeId &&
      l.status === "Approved" &&
      l.from <= date &&
      l.to >= date,
  )

// ---------- Staff attendance ----------

export type StaffMark = "Present" | "Late" | "Absent" | "On leave"

export type AttendanceDay = {
  employeeId: string
  date: string
  checkIn?: string
  checkOut?: string
  status: StaffMark
  hours: number
}

const pad = (n: number) => String(n).padStart(2, "0")
const toTime = (mins: number) =>
  `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

/** People who check in (visiting trainers log class hours only). */
export const attendees = employees.filter(
  (e) => e.payBasis === "Monthly" && e.status !== "Invited",
)

export const ATTENDANCE_FROM = "2026-10-01"
export const NOW = "11:15"

function makeAttendance(): AttendanceDay[] {
  const rows: AttendanceDay[] = []
  for (let d = ATTENDANCE_FROM; d <= TODAY; d = addDays(d, 1)) {
    if (!isWorkingDay(d)) continue
    for (const e of attendees) {
      const h = hash(e.id + d)
      if (onLeave(e.id, d)) {
        rows.push({ employeeId: e.id, date: d, status: "On leave", hours: 0 })
        continue
      }
      if (h % 29 === 0 && d !== TODAY) {
        rows.push({ employeeId: e.id, date: d, status: "Absent", hours: 0 })
        continue
      }
      const late = h % 9 === 0
      const inMin = late ? 9 * 60 + 16 + (h % 30) : 8 * 60 + 45 + (h % 24)
      const outMin = 17 * 60 + (h % 41)
      const today = d === TODAY
      // Nobody has left yet at 11:15; one person is still on the way.
      if (today && h % 11 === 0) continue
      rows.push({
        employeeId: e.id,
        date: d,
        checkIn: toTime(inMin),
        checkOut: today ? undefined : toTime(outMin),
        status: late ? "Late" : "Present",
        hours: today ? 0 : Math.round(((outMin - inMin) / 60) * 10) / 10,
      })
    }
  }
  return rows
}

export const staffAttendance: AttendanceDay[] = makeAttendance()
export const attendanceFor = (employeeId: string) =>
  staffAttendance.filter((a) => a.employeeId === employeeId)

export function attendanceSummary(
  employeeId: string,
  month = TODAY.slice(0, 7),
) {
  const rows = attendanceFor(employeeId).filter((a) => a.date.startsWith(month))
  return {
    present: rows.filter((r) => r.status === "Present").length,
    late: rows.filter((r) => r.status === "Late").length,
    absent: rows.filter((r) => r.status === "Absent").length,
    leave: rows.filter((r) => r.status === "On leave").length,
    hours: Math.round(rows.reduce((n, r) => n + r.hours, 0)),
  }
}

export const lateBy = (checkIn: string) =>
  Math.max(0, minutesOf(checkIn) - minutesOf(OFFICE.start))

// ---------- Hours taught ----------

export const payrollMonths = [
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
]

/** Class hours taught in a month (October comes from the live trainer record). */
export function hoursTaught(trainerId: string, month: string) {
  const t = trainers.find((x) => x.id === trainerId)
  if (!t || monthStart(t.joined) > `${month}-01`) return 0
  if (month === TODAY.slice(0, 7)) return t.hoursThisMonth
  const base = t.monthlySalary ? 58 : 24
  return Math.max(0, base + (hash(t.id + month) % 13) - 4)
}

// ---------- Contracts ----------

export type ContractKind = "Permanent" | "Fixed term" | "Visiting"

export type Contract = {
  employeeId: string
  kind: ContractKind
  start: string
  end?: string
  noticeDays: number
  documents: { name: string; uploaded: boolean }[]
}

const docNames = [
  "Signed contract",
  "CNIC copy",
  "Degree / transcripts",
  "Experience letter",
]

/** "Mar 2027" → last day of that month. */
function endOf(label: string) {
  if (label === "—") return undefined
  return addDays(addMonths(monthStart(label), 1), -1)
}

export const contracts: Contract[] = employees.map((e) => {
  const s = staff.find((x) => x.id === e.id)
  const visiting = e.payBasis === "Hourly"
  const end = s
    ? endOf(s.contractEnd)
    : visiting
      ? "2027-01-31"
      : addDays(addMonths(e.joined, 36), -1)
  return {
    employeeId: e.id,
    kind: s && !end ? "Permanent" : visiting ? "Visiting" : "Fixed term",
    start: e.joined,
    end,
    noticeDays: visiting ? 14 : 30,
    documents: docNames.map((name, i) => ({
      name,
      uploaded:
        !(i === 3 && hash(e.id) % 3 === 0) &&
        !(i === 0 && e.status === "Invited"),
    })),
  }
})
export const contractFor = (employeeId: string) =>
  contracts.find((c) => c.employeeId === employeeId)!

export const contractState = (
  c: Contract,
): "Active" | "Ending soon" | "Expired" =>
  !c.end
    ? "Active"
    : c.end < TODAY
      ? "Expired"
      : c.end <= addDays(TODAY, 90)
        ? "Ending soon"
        : "Active"

// ---------- Payroll ----------

export type PayrollStatus = "Draft" | "Approved" | "Paid"

export type PayLine = { label: string; amount: number }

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
  daysWorked?: number
  late?: number
}

export const ALLOWANCES = 8000

/**
 * Simplified salaried income-tax slabs (yearly, PKR). Demo values to confirm with
 * the institute's tax adviser; they move to Settings in Step 10.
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

const unpaidDays = (employeeId: string, month: string) =>
  leaveFor(employeeId)
    .filter(
      (l) =>
        l.type === "Unpaid" &&
        l.status === "Approved" &&
        l.from.startsWith(month),
    )
    .reduce((n, l) => n + l.days, 0)

function payslipFor(e: Employee, month: string, seq: number): Payslip | null {
  if (e.joined > `${month}-01` || e.status === "Invited") return null
  const earnings: PayLine[] = []
  const deductions: PayLine[] = []
  let hours: number | undefined
  if (e.payBasis === "Hourly") {
    hours = hoursTaught(e.id, month)
    if (!hours) return null
    earnings.push({
      label: `Teaching ${hours} h × ${e.rate!.toLocaleString("en-US")}`,
      amount: hours * e.rate!,
    })
  } else {
    earnings.push({ label: "Basic salary", amount: e.salary! })
    earnings.push({
      label: "Transport & medical allowance",
      amount: ALLOWANCES,
    })
    if (e.kind === "Trainer") {
      hours = hoursTaught(e.id, month)
      const extra = hours - TEACHING_LOAD
      if (extra > 0)
        earnings.push({
          label: `Extra teaching ${extra} h × ${e.rate!.toLocaleString("en-US")}`,
          amount: extra * e.rate!,
        })
    }
    const unpaid = unpaidDays(e.id, month)
    if (unpaid)
      deductions.push({
        label: `Unpaid leave ${unpaid} day${unpaid > 1 ? "s" : ""}`,
        amount: Math.round((e.salary! / 26) * unpaid),
      })
  }
  const gross = earnings.reduce((n, l) => n + l.amount, 0)
  const tax = monthlyTax(gross, e.payBasis)
  deductions.unshift({
    label: e.payBasis === "Hourly" ? "Withholding tax (10%)" : "Income tax",
    amount: tax,
  })
  const net = gross - deductions.reduce((n, l) => n + l.amount, 0)
  const summary =
    month === TODAY.slice(0, 7) && e.payBasis === "Monthly"
      ? attendanceSummary(e.id, month)
      : null
  return {
    number: `PS-${month}-${pad(seq)}`,
    month,
    employeeId: e.id,
    payBasis: e.payBasis,
    hours,
    rate: e.rate,
    earnings,
    deductions,
    gross,
    tax,
    net,
    daysWorked: summary ? summary.present + summary.late : undefined,
    late: summary?.late,
  }
}

export type PayrollRun = {
  month: string
  status: PayrollStatus
  paidOn?: string
  approvedBy?: string
  payslips: Payslip[]
}

export const payrollRuns: PayrollRun[] = payrollMonths.map((month) => {
  const current = month === TODAY.slice(0, 7)
  let seq = 1
  const payslips = employees
    .map((e) => payslipFor(e, month, seq))
    .filter((p): p is Payslip => !!p)
    .map((p) => ({ ...p, number: `PS-${month}-${pad(seq++)}` }))
  return {
    month,
    status: current ? "Draft" : "Paid",
    paidOn: current ? undefined : addMonths(`${month}-01`, 1),
    approvedBy: current ? undefined : "Ayesha Khan",
    payslips,
  }
})

export const runFor = (month: string) =>
  payrollRuns.find((r) => r.month === month)
export const payslipsFor = (employeeId: string) =>
  payrollRuns
    .flatMap((r) => r.payslips.map((p) => ({ ...p, status: r.status })))
    .filter((p) => p.employeeId === employeeId)
    .reverse()

export const runTotals = (r: PayrollRun) => ({
  people: r.payslips.length,
  gross: r.payslips.reduce((n, p) => n + p.gross, 0),
  tax: r.payslips.reduce((n, p) => n + p.tax, 0),
  net: r.payslips.reduce((n, p) => n + p.net, 0),
})

/** Payroll cost (gross) of paid runs per month, for the finance report. */
export const payrollCost = (month: string) => {
  const r = runFor(month)
  return r && r.status === "Paid" ? runTotals(r).gross : 0
}

/** Finance report months with paid payroll added to expenses. */
export function monthlyTotalsWithPayroll() {
  return monthlyTotals().map((m) => {
    const payroll = payrollCost(m.month)
    return {
      ...m,
      payroll,
      other: m.expenses,
      expenses: m.expenses + payroll,
      net: m.net - payroll,
    }
  })
}

/** People who can take leave, with days left per type. */
export const leavePeople = (list: Employee[] = employees) =>
  list
    .filter((e) => e.payBasis === "Monthly")
    .map((e) => ({
      id: e.id,
      name: e.name,
      designation: e.designation,
      isTrainer: e.kind === "Trainer",
      balance: Object.fromEntries(
        leaveBalance(e.id).map((b) => [b.type, b.left]),
      ) as Record<string, number>,
    }))

/** Leave requests with the requester's name and balance, for the leave screens. */
export const leaveRows = (list: LeaveRequest[] = leaveRequests) =>
  list.map((l) => {
    const p = leavePeople().find((x) => x.id === l.employeeId)!
    return {
      ...l,
      name: p.name,
      designation: p.designation,
      isTrainer: p.isTrainer,
      balance: p.balance,
    }
  })

export const trainersOnPayroll = employees.filter(
  (e) => e.kind === "Trainer" && e.status !== "Invited",
)
