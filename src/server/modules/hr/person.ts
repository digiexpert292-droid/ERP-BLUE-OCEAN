import "server-only"
import type { Employee } from "@/lib/hr-rules"
import { monthStart } from "@/lib/hr-rules"
import { addDays, campusToday } from "@/lib/time"
import type { Context } from "@/server/context/context"
import { requirePermission } from "@/server/guards/guards"
import { attendanceOf, hoursTaughtOf } from "./attendance"
import {
  leaveBalances,
  leaveRows,
  type LeaveBalance,
  type LeaveRow,
} from "./leave"
import { payslipsOf, type MyPayslip } from "./payroll"
import { loadPeople } from "./people"

// One person's HR record for their staff or trainer profile: recent
// attendance, leave, hours taught and payslips. Needs "staff" view.

export type PersonHr = {
  employee: Employee
  attendance: Awaited<ReturnType<typeof attendanceOf>>
  balances: LeaveBalance[]
  leave: LeaveRow[]
  hours: { month: string; hours: number }[]
  payslips: MyPayslip[]
}

/** The last six months, newest first, e.g. ["2026-12", "2026-11", …]. */
function lastMonths(today: string, count = 6) {
  const months = [today.slice(0, 7)]
  while (months.length < count)
    months.push(addDays(monthStart(months.at(-1)!), -1).slice(0, 7))
  return months
}

export async function personHr(
  ctx: Context,
  userId: string | null,
): Promise<PersonHr | null> {
  await requirePermission(ctx, "staff", "view")
  if (!userId) return null
  const [employee] = await loadPeople(ctx.db, { userId, left: true })
  if (!employee) return null
  const [attendance, balances, leave, hours, payslips] = await Promise.all([
    attendanceOf(ctx.db, userId),
    leaveBalances(ctx, userId),
    leaveRows(ctx),
    hoursTaughtOf(ctx.db, userId, lastMonths(campusToday())),
    payslipsOf(ctx.db, userId),
  ])
  return {
    employee,
    attendance,
    balances,
    leave: leave.filter((r) => r.userId === userId),
    hours,
    payslips,
  }
}
