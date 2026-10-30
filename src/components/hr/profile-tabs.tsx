import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { leaveTone } from "@/components/hr/leave-manager"
import { monthName } from "@/components/hr/payslip"
import {
  TEACHING_LOAD,
  attendanceFor,
  contractFor,
  contractState,
  employeeById,
  hoursTaught,
  lateBy,
  leaveBalance,
  leaveFor,
  payrollMonths,
} from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

// Server-rendered HR tabs shared by the staff and trainer profiles.

export function HoursTaughtTab({ trainerId }: { trainerId: string }) {
  const e = employeeById(trainerId)!
  const months = [...payrollMonths].reverse().slice(0, 6)
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead className="text-right">Classes</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead className="text-right">Paid extra</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map((m) => {
            const h = hoursTaught(trainerId, m)
            const paid =
              e.payBasis === "Hourly" ? h : Math.max(0, h - TEACHING_LOAD)
            return (
              <TableRow key={m}>
                <TableCell className="font-medium">{monthName(m)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {Math.round(h / 2)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{h} h</TableCell>
                <TableCell className="text-right tabular-nums">
                  {paid ? formatMoney(paid * e.rate!) : "—"}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

export function LeaveTab({ employeeId }: { employeeId: string }) {
  const list = leaveFor(employeeId)
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {leaveBalance(employeeId).map((b) => (
          <Card key={b.type} className="gap-1 p-4">
            <p className="text-sm text-muted-foreground">{b.type} leave</p>
            <p className="text-xl font-semibold tabular-nums">
              {b.left}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                of {b.entitled} days left
              </span>
            </p>
          </Card>
        ))}
      </div>
      <Card className="gap-0 py-0">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Dates</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Days</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-medium whitespace-nowrap">
                  {formatDate(l.from, { day: "numeric", month: "short" })}
                  {l.to !== l.from &&
                    ` – ${formatDate(l.to, { day: "numeric", month: "short" })}`}
                </TableCell>
                <TableCell>{l.type}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {l.days}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {l.reason}
                  {l.cover && ` · cover ${l.cover}`}
                </TableCell>
                <TableCell>
                  <StatusBadge status={l.status} tone={leaveTone[l.status]} />
                </TableCell>
              </TableRow>
            ))}
            {!list.length && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground"
                >
                  No leave this year.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  )
}

export function AttendanceTab({ employeeId }: { employeeId: string }) {
  const rows = [...attendanceFor(employeeId)].reverse().slice(0, 12)
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Check-in</TableHead>
            <TableHead>Check-out</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((a) => (
            <TableRow key={a.date}>
              <TableCell className="font-medium whitespace-nowrap">
                {formatDate(a.date, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </TableCell>
              <TableCell className="tabular-nums">
                {a.checkIn ?? "—"}
                {a.checkIn && lateBy(a.checkIn) > 15 && (
                  <span className="ml-1 text-xs text-warning">
                    +{lateBy(a.checkIn)} min
                  </span>
                )}
              </TableCell>
              <TableCell className="tabular-nums">
                {a.checkOut ?? "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {a.hours ? `${a.hours} h` : "—"}
              </TableCell>
              <TableCell>
                <StatusBadge
                  status={a.status}
                  tone={a.status === "On leave" ? "info" : undefined}
                />
              </TableCell>
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell
                colSpan={5}
                className="text-center text-muted-foreground"
              >
                Visiting trainers log class hours instead of check-in.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  )
}

export function ContractTab({ employeeId }: { employeeId: string }) {
  const e = employeeById(employeeId)!
  const c = contractFor(employeeId)
  const state = contractState(c)
  return (
    <Card>
      <CardContent>
        <SectionTitle
          title="Contract"
          description="Terms used by payroll."
          action={
            <StatusBadge
              status={state}
              tone={
                state === "Active"
                  ? "success"
                  : state === "Expired"
                    ? "danger"
                    : "warning"
              }
            />
          }
        />
        <InfoList
          columns={3}
          items={[
            { label: "Type", value: c.kind },
            { label: "Started", value: formatDate(c.start) },
            { label: "Ends", value: c.end ? formatDate(c.end) : "No end date" },
            {
              label: e.payBasis === "Hourly" ? "Hourly rate" : "Monthly salary",
              value: formatMoney(e.payBasis === "Hourly" ? e.rate! : e.salary!),
            },
            { label: "Notice period", value: `${c.noticeDays} days` },
            { label: "Salary account", value: e.bank },
            {
              label: "Documents",
              value: c.documents
                .map((d) => `${d.name}${d.uploaded ? "" : " (missing)"}`)
                .join(", "),
            },
          ]}
        />
      </CardContent>
    </Card>
  )
}
