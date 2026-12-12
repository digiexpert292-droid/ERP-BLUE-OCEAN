import type { Metadata } from "next"
import { Suspense } from "react"
import { CalendarCheck, Clock, UserRoundX, Wallet } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LeaveManager } from "@/components/hr/leave-manager"
import { PayslipsList } from "@/components/hr/payslips-list"
import { HoursTaughtTab } from "@/components/hr/profile-tabs"
import { monthStart } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myHoursTaught } from "@/server/modules/hr/attendance"
import {
  coverChoices,
  leaveBalances,
  leaveHolidays,
  leaveRows,
} from "@/server/modules/hr/leave"
import { myPayslips } from "@/server/modules/hr/payroll"
import { hrSelf } from "@/server/modules/hr/people"

export const metadata: Metadata = { title: "Leave & pay" }

async function LeavePay() {
  const ctx = await getContext()
  const today = campusToday()
  const me = await hrSelf(ctx)
  if (!me)
    return (
      <EmptyState
        icon={UserRoundX}
        title="You are not on the HR records yet"
        description="Ask the office to add you as a trainer with a login."
      />
    )
  const months = [today.slice(0, 7)]
  for (let i = 0; i < 5; i++)
    months.push(addDays(monthStart(months.at(-1)!), -1).slice(0, 7))
  const [rows, balances, covers, holidays, hours, slips] = await Promise.all([
    leaveRows(ctx),
    leaveBalances(ctx),
    coverChoices(ctx),
    leaveHolidays(ctx),
    myHoursTaught(ctx, months),
    myPayslips(ctx),
  ])
  const annual = balances.find((b) => b.type === "Annual")!
  const last = slips.find((p) => p.status === "Paid")
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Annual leave left"
          value={`${annual.left} days`}
          icon={CalendarCheck}
          tone="ocean"
          hint={`of ${annual.entitled}`}
        />
        <StatCard
          label="Hours this month"
          value={`${hours[0]?.hours ?? 0} h`}
          icon={Clock}
          tone="success"
        />
        <StatCard
          label="Last net pay"
          value={last ? formatMoney(last.net) : "—"}
          icon={Wallet}
        />
      </div>
      <Tabs defaultValue="leave">
        <TabsList className="mb-4">
          <TabsTrigger value="leave">Leave</TabsTrigger>
          <TabsTrigger value="hours">Hours taught</TabsTrigger>
          <TabsTrigger value="payslips">Payslips</TabsTrigger>
        </TabsList>
        <TabsContent value="leave">
          <LeaveManager
            self
            rows={rows}
            balances={balances}
            covers={covers}
            holidays={holidays}
            today={today}
            isTrainer={me.kind === "Trainer"}
            canDecide={false}
          />
        </TabsContent>
        <TabsContent value="hours">
          <HoursTaughtTab employee={me} months={hours} />
        </TabsContent>
        <TabsContent value="payslips">
          <PayslipsList employee={me} slips={slips} />
        </TabsContent>
      </Tabs>
    </>
  )
}

export default function TrainerLeavePayPage() {
  return (
    <>
      <PageHeader
        title="Leave & pay"
        description="Request leave, see your hours taught and download payslips."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <LeavePay />
      </Suspense>
    </>
  )
}
