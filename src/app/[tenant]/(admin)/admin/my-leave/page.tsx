import type { Metadata } from "next"
import { Suspense } from "react"
import { UserRoundX } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { CheckInCard } from "@/components/hr/check-in-card"
import { LeaveManager } from "@/components/hr/leave-manager"
import { PayslipsList } from "@/components/hr/payslips-list"
import { AttendanceTab } from "@/components/hr/profile-tabs"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myAttendance, officeHours } from "@/server/modules/hr/attendance"
import {
  coverChoices,
  leaveBalances,
  leaveHolidays,
  leaveRows,
} from "@/server/modules/hr/leave"
import { myPayslips } from "@/server/modules/hr/payroll"
import { hrSelf } from "@/server/modules/hr/people"

export const metadata: Metadata = { title: "My leave & pay" }

/** Self service for office staff; trainers have the same in their portal. */
async function MyLeave() {
  const ctx = await getContext()
  const today = campusToday()
  const me = await hrSelf(ctx)
  if (!me)
    return (
      <EmptyState
        icon={UserRoundX}
        title="You are not on the HR records"
        description="Leave, attendance and payslips are for people on the staff list. Ask HR to add you."
      />
    )
  const pay = ctx.modules.has("payroll")
  const [rows, balances, covers, holidays, days, office, slips] =
    await Promise.all([
      leaveRows(ctx),
      leaveBalances(ctx),
      coverChoices(ctx),
      leaveHolidays(ctx),
      myAttendance(ctx),
      officeHours(ctx.db, ctx.tenantId),
      pay ? myPayslips(ctx) : [],
    ])
  return (
    <>
      {me.payBasis === "Monthly" && (
        <CheckInCard
          today={today}
          day={days.find((d) => d.date === today)}
          office={office}
        />
      )}
      <Tabs defaultValue="leave">
        <TabsList className="mb-4">
          <TabsTrigger value="leave">Leave</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          {pay && <TabsTrigger value="payslips">Payslips</TabsTrigger>}
        </TabsList>
        <TabsContent value="leave">
          <LeaveManager
            self
            rows={rows.filter((r) => r.isOwn)}
            balances={balances}
            covers={covers}
            holidays={holidays}
            today={today}
            isTrainer={me.kind === "Trainer"}
            canDecide={false}
          />
        </TabsContent>
        <TabsContent value="attendance">
          <AttendanceTab days={days} />
        </TabsContent>
        {pay && (
          <TabsContent value="payslips">
            <PayslipsList employee={me} slips={slips} />
          </TabsContent>
        )}
      </Tabs>
    </>
  )
}

export default function MyLeavePage() {
  return (
    <>
      <PageHeader
        title="My leave & pay"
        description="Check in and out, request leave and see your payslips."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <MyLeave />
      </Suspense>
    </>
  )
}
