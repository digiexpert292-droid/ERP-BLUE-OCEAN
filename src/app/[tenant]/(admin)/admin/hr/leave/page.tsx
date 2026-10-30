import type { Metadata } from "next"
import { CalendarCheck, Clock, Plane, UserX } from "lucide-react"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LeaveManager } from "@/components/hr/leave-manager"
import {
  leaveBalance,
  leavePeople,
  leavePolicy,
  leaveRequests,
  leaveRows,
  trainersOnPayroll,
} from "@/lib/mock/hr"
import { holidays } from "@/lib/mock/calendar"
import { TODAY, addDays } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Leave requests" }

export default function LeavePage() {
  const people = leavePeople()
  const approved = leaveRequests.filter((l) => l.status === "Approved")
  const away = approved.filter((l) => l.from <= TODAY && l.to >= TODAY)
  const nextWeek = approved.filter(
    (l) => l.from > TODAY && l.from <= addDays(TODAY, 14),
  )
  return (
    <>
      <PageHeader
        title="Leave requests"
        description={`Yearly entitlement: ${leavePolicy.Annual} annual, ${leavePolicy.Casual} casual, ${leavePolicy.Sick} sick days. Unpaid leave is deducted in payroll.`}
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waiting for a decision"
          value={String(
            leaveRequests.filter((l) => l.status === "Pending").length,
          )}
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Away today"
          value={String(away.length)}
          icon={Plane}
          tone="ocean"
        />
        <StatCard
          label="Starting in 14 days"
          value={String(nextWeek.length)}
          icon={CalendarCheck}
        />
        <StatCard
          label="Days taken this year"
          value={String(approved.reduce((n, l) => n + l.days, 0))}
          icon={UserX}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <LeaveManager
          initial={leaveRows()}
          people={people}
          trainers={trainersOnPayroll.map((t) => t.name)}
          holidays={holidays.map((h) => h.date)}
        />
        <Card className="h-fit gap-0 py-0">
          <div className="border-b p-4">
            <h2 className="font-semibold">Balances</h2>
            <p className="text-sm text-muted-foreground">Days left this year</p>
          </div>
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead className="text-right">Annual</TableHead>
                <TableHead className="text-right">Casual</TableHead>
                <TableHead className="text-right">Sick</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  {leaveBalance(p.id).map((b) => (
                    <TableCell
                      key={b.type}
                      className={cn(
                        "text-right tabular-nums",
                        b.left <= 2 && "text-warning",
                      )}
                    >
                      {b.left}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}
