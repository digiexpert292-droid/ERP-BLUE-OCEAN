import "server-only"
import type { Context } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  LOW_ATTENDANCE_LIMIT,
  attendanceSummary,
  type AttendanceSummary,
} from "@/server/modules/schedule/attendance-stats"

// Dashboard figures from the database: attendance, students per programme
// and finance requests waiting on a decision. Viewers without access to a
// part get empty values for it rather than an error.

export type DashboardAlert = {
  id: string
  tone: "danger" | "warning" | "info"
  title: string
  detail: string
  href: string
}

export type DashboardApproval = { label: string; count: number; href: string }

export type DashboardInsights = {
  attendance: AttendanceSummary
  programmeMix: { key: string; label: string; value: number }[]
  financeApprovals: DashboardApproval[]
}

const NO_ATTENDANCE: AttendanceSummary = {
  overall: null,
  low: 0,
  byProgramme: [],
}

/** Students with a live enrolment, counted once per programme. */
async function programmeMix(ctx: Context) {
  if (!(await canDo(ctx, "students", "view"))) return []
  const rows = await ctx.db.enrolment.findMany({
    where: {
      status: { notIn: ["CANCELLED", "COMPLETED"] },
      student: { status: { not: "WITHDRAWN" } },
    },
    select: {
      studentId: true,
      batch: {
        select: {
          course: { select: { programme: { select: { shortName: true } } } },
        },
      },
    },
  })
  const students = new Map<string, Set<string>>()
  for (const r of rows) {
    const label = r.batch.course.programme.shortName
    students.set(label, (students.get(label) ?? new Set()).add(r.studentId))
  }
  return [...students]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, ids], i) => ({ key: `p${i}`, label, value: ids.size }))
}

/** Discounts, fee waivers and refunds waiting for a second person. */
export async function financeApprovals(
  ctx: Context,
): Promise<DashboardApproval[]> {
  if (!(await canDo(ctx, "fees", "view"))) return []
  const [discounts, waivers, refunds] = await Promise.all([
    ctx.db.discount.count({ where: { status: "PENDING" } }),
    ctx.db.feeWaiver.count({ where: { status: "PENDING" } }),
    ctx.db.refund.count({ where: { status: "PENDING" } }),
  ])
  return [
    {
      label: "Discount requests",
      count: discounts,
      href: "/admin/finance/discounts",
    },
    {
      label: "Fee waivers",
      count: waivers,
      href: "/admin/finance/discounts?tab=waivers",
    },
    {
      label: "Refund requests",
      count: refunds,
      href: "/admin/finance/payments?tab=refunds",
    },
  ]
}

export async function dashboardInsights(
  ctx: Context,
): Promise<DashboardInsights> {
  const [attendance, mix, finance] = await Promise.all([
    (await canDo(ctx, "attendance", "view"))
      ? attendanceSummary(ctx)
      : NO_ATTENDANCE,
    programmeMix(ctx),
    financeApprovals(ctx),
  ])
  return { attendance, programmeMix: mix, financeApprovals: finance }
}

/** Alerts from real figures; none when everything is fine. */
export function dashboardAlerts(
  insights: DashboardInsights,
  overdue: { students: number; amount: number } | null,
): DashboardAlert[] {
  const list: DashboardAlert[] = []
  if (overdue && overdue.students > 0)
    list.push({
      id: "overdue",
      tone: "danger",
      title: `${overdue.students} ${overdue.students === 1 ? "student has" : "students have"} overdue fees`,
      detail: `PKR ${overdue.amount.toLocaleString("en-US")} past the due date`,
      href: "/admin/finance/dues?tab=defaulters",
    })
  if (insights.attendance.low > 0)
    list.push({
      id: "attendance",
      tone: "warning",
      title: `${insights.attendance.low} ${insights.attendance.low === 1 ? "student is" : "students are"} below ${LOW_ATTENDANCE_LIMIT}% attendance`,
      detail: "See the at-risk list",
      href: "/admin/at-risk",
    })
  return list
}
