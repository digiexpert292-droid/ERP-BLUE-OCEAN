import type { Metadata } from "next"
import Link from "next/link"
import { Clock, GraduationCap, Percent, Wallet } from "lucide-react"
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
import { ReportExport } from "@/components/reports/report-export"
import { resultSheets, sheetRows } from "@/lib/mock/exams"
import {
  employeeById,
  hoursTaught,
  leaveFor,
  payrollMonths,
  runFor,
} from "@/lib/mock/hr"
import { batchesForTrainer, studentsInBatch, trainers } from "@/lib/mock/people"
import { batchAttendance } from "@/lib/mock/sessions"
import { formatMoney } from "@/lib/format"
import { TODAY, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Trainer report" }

export default function TrainerReportPage() {
  const months = payrollMonths.slice(-3)
  const thisMonth = TODAY.slice(0, 7)
  const lastPaid = payrollMonths.at(-2)!
  const rows = trainers.map((t) => {
    const own = batchesForTrainer(t.id)
    const att = own
      .map((b) => batchAttendance(b.id))
      .filter((a) => a.sessions > 0)
    const sheets = resultSheets.filter(
      (s) => s.status === "Published" && own.some((b) => b.id === s.batchId),
    )
    const results = sheets.flatMap((s) => sheetRows(s))
    const slip = runFor(lastPaid)?.payslips.find((p) => p.employeeId === t.id)
    return {
      t,
      batches: own.length,
      students: own.reduce((n, b) => n + studentsInBatch(b.id).length, 0),
      hours: months.map((m) => hoursTaught(t.id, m)),
      attendance: att.length
        ? Math.round(att.reduce((n, a) => n + a.rate, 0) / att.length)
        : null,
      passRate: results.length
        ? Math.round(
            (results.filter((r) => r.passing).length / results.length) * 100,
          )
        : null,
      leave: leaveFor(t.id)
        .filter((l) => l.status === "Approved")
        .reduce((n, l) => n + l.days, 0),
      pay: slip?.gross ?? 0,
      basis: employeeById(t.id)!.payBasis,
    }
  })
  const hoursNow = rows.reduce((n, r) => n + hoursTaught(r.t.id, thisMonth), 0)
  const withPass = rows.filter((r) => r.passRate !== null)

  return (
    <>
      <PageHeader
        title="Trainer report"
        description="Teaching load, attendance and results of each trainer's batches, leave and pay."
        actions={
          <ReportExport
            filename="trainer-report"
            printTargetId="report"
            sheets={[
              {
                name: "Trainers",
                rows: rows.map((r) => ({
                  Trainer: r.t.name,
                  Type: r.t.type,
                  Batches: r.batches,
                  Students: r.students,
                  ...Object.fromEntries(
                    months.map((m, i) => [`Hours ${m}`, r.hours[i]!]),
                  ),
                  "Batch attendance %": r.attendance ?? "",
                  "Pass rate %": r.passRate ?? "",
                  "Leave days": r.leave,
                  [`Pay ${lastPaid}`]: r.pay,
                })),
              },
            ]}
          />
        }
      />
      <div id="report" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Trainers"
            value={String(
              trainers.filter((t) => t.status !== "Invited").length,
            )}
            icon={GraduationCap}
            hint={`${trainers.filter((t) => t.type === "Visiting").length} visiting`}
          />
          <StatCard
            label="Hours this month"
            value={`${hoursNow} h`}
            icon={Clock}
            tone="ocean"
          />
          <StatCard
            label="Average pass rate"
            value={
              withPass.length
                ? `${Math.round(withPass.reduce((n, r) => n + r.passRate!, 0) / withPass.length)}%`
                : "—"
            }
            icon={Percent}
            tone="success"
            hint="published units"
          />
          <StatCard
            label={`Trainer pay ${formatDate(`${lastPaid}-01`, { month: "short" })}`}
            value={formatMoney(rows.reduce((n, r) => n + r.pay, 0))}
            icon={Wallet}
            hint="gross"
          />
        </div>
        <Card className="gap-0 py-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Trainer</TableHead>
                <TableHead className="text-right">Batches</TableHead>
                <TableHead className="text-right">Students</TableHead>
                {months.map((m) => (
                  <TableHead key={m} className="text-right">
                    {formatDate(`${m}-01`, { month: "short" })} h
                  </TableHead>
                ))}
                <TableHead className="text-right">Attendance</TableHead>
                <TableHead className="text-right">Pass rate</TableHead>
                <TableHead className="text-right">Leave</TableHead>
                <TableHead className="text-right">
                  Pay ({formatDate(`${lastPaid}-01`, { month: "short" })})
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.t.id}>
                  <TableCell>
                    <Link
                      href={`/admin/trainers/${r.t.id}`}
                      className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {r.t.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {r.t.type} · {r.basis === "Hourly" ? "hourly" : "salary"}
                    </p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.batches}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.students}
                  </TableCell>
                  {r.hours.map((h, i) => (
                    <TableCell
                      key={months[i]}
                      className="text-right tabular-nums"
                    >
                      {h}
                    </TableCell>
                  ))}
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      r.attendance !== null &&
                        r.attendance < 75 &&
                        "text-destructive",
                    )}
                  >
                    {r.attendance !== null ? `${r.attendance}%` : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.passRate !== null ? `${r.passRate}%` : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.leave} d
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.pay ? formatMoney(r.pay) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  )
}
