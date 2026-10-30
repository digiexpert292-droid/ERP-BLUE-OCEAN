import type { Metadata } from "next"
import { CalendarCheck, Clock, Wallet } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LeaveManager } from "@/components/hr/leave-manager"
import { PayslipsList } from "@/components/hr/payslips-list"
import { HoursTaughtTab } from "@/components/hr/profile-tabs"
import {
  employeeById,
  hoursTaught,
  leaveBalance,
  leaveFor,
  leavePeople,
  leaveRows,
  payslipsFor,
  trainersOnPayroll,
} from "@/lib/mock/hr"
import { CURRENT_TRAINER_ID } from "@/lib/mock/people"
import { formatMoney } from "@/lib/format"
import { holidays } from "@/lib/mock/calendar"
import { TODAY } from "@/lib/time"

export const metadata: Metadata = { title: "Leave & pay" }

export default function TrainerLeavePayPage() {
  const me = employeeById(CURRENT_TRAINER_ID)!
  const annual = leaveBalance(me.id).find((b) => b.type === "Annual")!
  const last = payslipsFor(me.id).find((p) => p.status === "Paid")
  return (
    <>
      <PageHeader
        title="Leave & pay"
        description="Request leave, see your hours taught and download payslips."
      />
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
          value={`${hoursTaught(me.id, TODAY.slice(0, 7))} h`}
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
            self={me.id}
            initial={leaveRows(leaveFor(me.id))}
            people={leavePeople([me])}
            trainers={trainersOnPayroll.map((t) => t.name)}
            holidays={holidays.map((h) => h.date)}
          />
        </TabsContent>
        <TabsContent value="hours">
          <HoursTaughtTab trainerId={me.id} />
        </TabsContent>
        <TabsContent value="payslips">
          <PayslipsList employee={me} slips={payslipsFor(me.id)} />
        </TabsContent>
      </Tabs>
    </>
  )
}
