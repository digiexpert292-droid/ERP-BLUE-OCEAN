import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/shared/status-badge"
import { leaveTone } from "@/components/hr/hr-tones"
import { monthName } from "@/components/hr/payslip"
import { TEACHING_LOAD, type Employee } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import type { PersonHr } from "@/server/modules/hr/person"

// Server-rendered HR tabs for the trainer portal and staff/trainer profiles.

/** Hours taught per month and the pay they earn on top of any salary. */
export function HoursTaughtTab({
  employee: e,
  months,
}: {
  employee: Employee
  months: { month: string; hours: number }[]
}) {
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead className="text-right">Paid per hour</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map(({ month, hours }) => {
            const paid =
              e.payBasis === "Hourly"
                ? hours
                : Math.max(0, hours - TEACHING_LOAD)
            return (
              <TableRow key={month}>
                <TableCell className="font-medium">
                  {monthName(month)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {hours} h
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {paid && e.rate ? formatMoney(paid * e.rate) : "—"}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

/** Recent check-ins, newest first. */
export function AttendanceTab({ days }: { days: PersonHr["attendance"] }) {
  if (!days.length)
    return (
      <EmptyState
        title="No attendance yet"
        description="Days show here once they check in, or HR marks them."
      />
    )
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Day</TableHead>
            <TableHead>Check-in</TableHead>
            <TableHead>Check-out</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {days.map((d) => (
            <TableRow key={d.date}>
              <TableCell className="font-medium">
                {formatDate(d.date)}
              </TableCell>
              <TableCell className="tabular-nums">{d.checkIn ?? "—"}</TableCell>
              <TableCell className="tabular-nums">
                {d.checkOut ?? "—"}
              </TableCell>
              <TableCell>
                <StatusBadge status={d.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

/** Days left per leave type this year, and every request. */
export function LeaveTab({
  balances,
  requests,
}: {
  balances: PersonHr["balances"]
  requests: PersonHr["leave"]
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {balances.map((b) => (
          <Card key={b.type} className="gap-1 p-4">
            <p className="text-sm text-muted-foreground">{b.type} leave</p>
            <p className="text-2xl font-semibold tabular-nums">
              {b.left}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / {b.entitled} days left
              </span>
            </p>
          </Card>
        ))}
      </div>
      {requests.length ? (
        <Card className="gap-0 py-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.type}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(r.from)} – {formatDate(r.to)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.days}
                  </TableCell>
                  <TableCell className="max-w-64 truncate">
                    {r.reason}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} tone={leaveTone[r.status]} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <EmptyState
          title="No leave requests"
          description="Requests show here once they apply under Leave."
        />
      )}
    </div>
  )
}
