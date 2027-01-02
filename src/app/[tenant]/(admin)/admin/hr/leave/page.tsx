import type { Metadata } from "next"
import { Suspense } from "react"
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
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LeaveManager } from "@/components/hr/leave-manager"
import { leavePolicy } from "@/lib/hr-rules"
import { addDays, campusToday } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import {
  coverChoices,
  leaveBalances,
  leaveHolidays,
  leaveRows,
} from "@/server/modules/hr/leave"
import { hrPeople, hrSelf } from "@/server/modules/hr/people"

export const metadata: Metadata = { title: "Leave requests" }

async function Leave() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, me, people, covers, holidays, canDecide] = await Promise.all([
    leaveRows(ctx),
    hrSelf(ctx),
    hrPeople(ctx),
    coverChoices(ctx),
    leaveHolidays(ctx),
    canDo(ctx, "staff", "full"),
  ])
  const [mine, ...all] = await Promise.all([
    me ? leaveBalances(ctx) : null,
    ...people.map((p) => leaveBalances(ctx, p.id)),
  ])
  const monthly = people.filter((p) => p.payBasis === "Monthly")
  const balances = all.filter((_, i) => people[i]!.payBasis === "Monthly")
  const everyone = people.flatMap((p, i) =>
    p.id === me?.id
      ? []
      : [
          {
            id: p.id,
            name: p.name,
            isTrainer: p.kind === "Trainer",
            left: Object.fromEntries(
              all[i]!.map((b) => [b.type, b.left - b.pending]),
            ),
          },
        ],
  )
  const year = today.slice(0, 4)
  const approved = rows.filter((l) => l.status === "Approved")
  const away = approved.filter((l) => l.from <= today && l.to >= today)
  const soon = approved.filter(
    (l) => l.from > today && l.from <= addDays(today, 14),
  )
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waiting for a decision"
          value={String(rows.filter((l) => l.status === "Pending").length)}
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
          value={String(soon.length)}
          icon={CalendarCheck}
        />
        <StatCard
          label="Days taken this year"
          value={String(
            approved
              .filter((l) => l.from.startsWith(year))
              .reduce((n, l) => n + l.days, 0),
          )}
          icon={UserX}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <LeaveManager
          rows={rows}
          balances={mine}
          covers={covers}
          holidays={holidays}
          today={today}
          isTrainer={me?.kind === "Trainer"}
          canDecide={canDecide}
          people={everyone}
        />
        <Card className="h-fit gap-0 py-0">
          <div className="border-b p-4">
            <h2 className="font-semibold">Balances</h2>
            <p className="text-sm text-muted-foreground">Days left in {year}</p>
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
              {monthly.map((p, i) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  {balances[i]!.map((b) => (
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
              {!monthly.length && (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground"
                  >
                    No one on HR yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}

export default function LeavePage() {
  return (
    <>
      <PageHeader
        title="Leave requests"
        description={`Default yearly entitlement: ${leavePolicy.Annual} annual, ${leavePolicy.Casual} casual, ${leavePolicy.Sick} sick days (a contract can set its own). Unpaid leave is deducted in payroll.`}
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Leave />
      </Suspense>
    </>
  )
}
