import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { CalendarX, Clock, GraduationCap, Wallet } from "lucide-react"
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
import { ReportExport } from "@/components/reports/report-export"
import { monthStart } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { trainerReport } from "@/server/modules/hr/payroll"

export const metadata: Metadata = { title: "Trainer report" }

const before = (month: string) => addDays(monthStart(month), -1).slice(0, 7)
const short = (month: string) =>
  formatDate(monthStart(month), { month: "short" })

async function Report() {
  const ctx = await getContext()
  const thisMonth = campusToday().slice(0, 7)
  const months = [before(before(thisMonth)), before(thisMonth), thisMonth]
  const payMonth = before(thisMonth)
  const { rows, showPay } = await trainerReport(ctx, months, payMonth)
  const hoursNow = rows.reduce((n, r) => n + r.hours[2]!, 0)

  return (
    <>
      <div className="mb-4 flex justify-end">
        <ReportExport
          filename="trainer-report"
          printTargetId="report"
          sheets={[
            {
              name: "Trainers",
              rows: rows.map((r) => ({
                Trainer: r.name,
                Type: r.type,
                Batches: r.batches,
                Students: r.students,
                ...Object.fromEntries(
                  months.map((m, i) => [`Hours ${m}`, r.hours[i]!]),
                ),
                "Leave days": r.leaveDays,
                ...(showPay && { [`Net pay ${payMonth}`]: r.pay ?? "" }),
              })),
            },
          ]}
        />
      </div>
      <div id="report" className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Trainers"
            value={String(rows.length)}
            icon={GraduationCap}
            hint={`${rows.filter((r) => r.type === "Visiting").length} visiting`}
          />
          <StatCard
            label="Hours this month"
            value={`${hoursNow} h`}
            icon={Clock}
            tone="ocean"
          />
          <StatCard
            label="Leave days this year"
            value={String(rows.reduce((n, r) => n + r.leaveDays, 0))}
            icon={CalendarX}
          />
          {showPay && (
            <StatCard
              label={`Trainer pay ${short(payMonth)}`}
              value={formatMoney(rows.reduce((n, r) => n + (r.pay ?? 0), 0))}
              icon={Wallet}
              hint="net, approved runs"
            />
          )}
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
                    {short(m)} h
                  </TableHead>
                ))}
                <TableHead className="text-right">Leave</TableHead>
                {showPay && (
                  <TableHead className="text-right">
                    Pay ({short(payMonth)})
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.userId}>
                  <TableCell>
                    <Link
                      href={r.href}
                      className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {r.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {r.type} · {r.payBasis === "Hourly" ? "hourly" : "salary"}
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
                  <TableCell className="text-right tabular-nums">
                    {r.leaveDays} d
                  </TableCell>
                  {showPay && (
                    <TableCell className="text-right tabular-nums">
                      {r.pay !== null ? formatMoney(r.pay) : "—"}
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell
                    colSpan={showPay ? 8 : 7}
                    className="text-center text-muted-foreground"
                  >
                    No trainers with a login yet.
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

export default function TrainerReportPage() {
  return (
    <>
      <PageHeader
        title="Trainer report"
        description="Teaching load from completed classes and leave for each trainer."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Report />
      </Suspense>
    </>
  )
}
