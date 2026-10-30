import {
  batchById,
  courseById,
  intakeById,
  programmeOf,
  programmes,
  roomById,
} from "@/lib/mock/academics"
import { tickets } from "@/lib/mock/communication"
import type { StudentRow, TodayClass } from "@/lib/mock/dashboard"
import { exams, resultSheets } from "@/lib/mock/exams"
import {
  discounts,
  dues,
  payments,
  refunds,
  sumPkr,
  toPkr,
  feeSummaryFor,
} from "@/lib/mock/finance"
import {
  contractState,
  contracts,
  leaveRequests,
  payrollRuns,
} from "@/lib/mock/hr"
import { quizzes, unitMarks } from "@/lib/mock/lms"
import { students, trainerById } from "@/lib/mock/people"
import { sessionsOn } from "@/lib/mock/sessions"
import { TODAY, addDays } from "@/lib/time"

// Live figures for dashboards and reports, computed from the other mock modules
// (the API computes the same from the database later).

const MONTH = TODAY.slice(0, 7)
const LAST_MONTH = addDays(`${MONTH}-01`, -1).slice(0, 7)
export const LOW_ATTENDANCE = 75

const current = students.filter(
  (s) => s.status !== "Withdrawn" && s.status !== "Completed",
)

export function kpis() {
  const today = sessionsOn(TODAY)
  const attending = current.filter((s) => s.attendance > 0)
  const income = sumPkr(payments.filter((p) => p.date.startsWith(MONTH)))
  const incomeLast = sumPkr(
    payments.filter((p) => p.date.startsWith(LAST_MONTH)),
  )
  return {
    activeStudents: students.filter((s) => s.status === "Active").length,
    waitingToStart: students.filter((s) => s.status === "Enrolled").length,
    classesToday: today.filter((s) => s.status !== "Cancelled").length,
    liveNow: today.filter((s) => s.status === "Live").length,
    attendance: attending.length
      ? Math.round(
          (attending.reduce((n, s) => n + s.attendance, 0) / attending.length) *
            10,
        ) / 10
      : 0,
    lowAttendance: attending.filter((s) => s.attendance < LOW_ATTENDANCE)
      .length,
    incomeThisMonth: income,
    incomeChange: incomeLast
      ? Math.round(((income - incomeLast) / incomeLast) * 1000) / 10
      : undefined,
    outstanding: dues.reduce((n, d) => n + toPkr(d.outstanding, d.currency), 0),
    overdue: dues
      .filter((d) => d.status === "Overdue")
      .reduce((n, d) => n + toPkr(d.outstanding, d.currency), 0),
    overdueStudents: new Set(
      dues.filter((d) => d.status === "Overdue").map((d) => d.studentId),
    ).size,
  }
}

export function programmeMix() {
  return programmes.map((p, i) => ({
    key: `p${i}`,
    label: p.short,
    value: current.filter(
      (s) => programmeOf(batchById(s.batchId).courseId).id === p.id,
    ).length,
  }))
}

export function attendanceByProgramme() {
  return programmes
    .map((p) => {
      const list = current.filter(
        (s) =>
          s.attendance > 0 &&
          programmeOf(batchById(s.batchId).courseId).id === p.id,
      )
      return {
        programme: p.short,
        attendance: list.length
          ? Math.round(list.reduce((n, s) => n + s.attendance, 0) / list.length)
          : 0,
      }
    })
    .filter((p) => p.attendance > 0)
}

export function todayClassList(): TodayClass[] {
  return sessionsOn(TODAY).map((s) => ({
    id: s.id,
    time: s.start,
    batch: batchById(s.batchId).code,
    topic: s.topic,
    trainer: trainerById(s.trainerId ?? "")?.name ?? "Unassigned",
    room: roomById(s.roomId).name,
    status: s.status,
  }))
}

export function recentStudentRows(limit = 8): StudentRow[] {
  return [...students]
    .sort((a, b) => b.id.localeCompare(a.id))
    .slice(0, limit)
    .map((s) => {
      const batch = batchById(s.batchId)
      return {
        id: s.id,
        name: s.name,
        programme: programmeOf(batch.courseId).short,
        batch: batch.code,
        intake: intakeById(batch.intakeId).name,
        attendance: s.attendance,
        fees: feeSummaryFor(s).status,
        status: s.status,
      }
    })
}

export type Approval = { label: string; count: number; href: string }

/** Everything waiting on a decision, grouped by who usually decides. */
export function approvals() {
  return {
    academic: [
      {
        label: "Result sheets",
        count: resultSheets.filter((r) => r.status === "Pending approval")
          .length,
        href: "/admin/exams/results",
      },
      {
        label: "Quizzes",
        count: quizzes.filter((q) => q.status === "Pending approval").length,
        href: "/admin/quizzes",
      },
      {
        label: "Unit marks",
        count: unitMarks.filter((m) => m.status === "Sent for approval").length,
        href: "/admin/quizzes",
      },
    ],
    finance: [
      {
        label: "Discount requests",
        count: discounts.filter((d) => d.status === "Pending").length,
        href: "/admin/finance/discounts",
      },
      {
        label: "Refund requests",
        count: refunds.filter((r) => r.status === "Pending").length,
        href: "/admin/finance/refunds",
      },
      {
        label: "Payroll to approve",
        count: payrollRuns.filter((r) => r.status === "Draft").length,
        href: "/admin/finance/payroll",
      },
    ],
    hr: [
      {
        label: "Leave requests",
        count: leaveRequests.filter((l) => l.status === "Pending").length,
        href: "/admin/hr/leave",
      },
    ],
  } satisfies Record<string, Approval[]>
}

export type Alert = {
  id: string
  tone: "danger" | "warning" | "info"
  title: string
  detail: string
  href: string
}

export function alerts(): Alert[] {
  const k = kpis()
  const soonExams = exams.filter(
    (e) => e.status === "Scheduled" && e.date <= addDays(TODAY, 14),
  )
  const ending = contracts.filter((c) => contractState(c) === "Ending soon")
  const open = tickets.filter((t) => t.status !== "Resolved")
  const list: Alert[] = [
    {
      id: "overdue",
      tone: "danger",
      title: `${k.overdueStudents} students have overdue fees`,
      detail: `PKR ${k.overdue.toLocaleString("en-US")} past the due date`,
      href: "/admin/finance/dues",
    },
    {
      id: "attendance",
      tone: "warning",
      title: `${k.lowAttendance} students below ${LOW_ATTENDANCE}% attendance`,
      detail: "Warnings sent to students and guardians",
      href: "/admin/attendance",
    },
    {
      id: "exams",
      tone: "info",
      title: `${soonExams.length} exams in the next 14 days`,
      detail: soonExams[0]
        ? `First: ${batchById(soonExams[0].batchId).code} · ${soonExams[0].unit}`
        : "Nothing scheduled",
      href: "/admin/exams",
    },
    {
      id: "contracts",
      tone: "warning",
      title: `${ending.length} contracts end within 90 days`,
      detail: "Renew or plan replacements",
      href: "/admin/hr/contracts",
    },
    {
      id: "tickets",
      tone: "info",
      title: `${open.length} open support tickets`,
      detail: `${open.filter((t) => t.priority === "High").length} high priority`,
      href: "/admin/tickets",
    },
  ]
  return list.filter((a) => !a.title.startsWith("0 "))
}

/** Per-course figures for the academic report. */
export function courseOutcomes() {
  return [...new Set(current.map((s) => batchById(s.batchId).courseId))].map(
    (courseId) => {
      const list = current.filter(
        (s) => batchById(s.batchId).courseId === courseId,
      )
      return { course: courseById(courseId), students: list }
    },
  )
}
