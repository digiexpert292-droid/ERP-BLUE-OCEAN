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
import { MonthFilter } from "@/components/reports/report-filters"
import { monthStart } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { trainerReport } from "@/server/modules/hr/payroll"

export const metadata: Metadata = { title: "Trainer report" }

const before = (month: string) => addDays(monthStart(month), -1).slice(0, 7)
const short = (month: string) =>
  formatDate(monthStart(month), { month: "short" })

type Props = PageProps<"/[tenant]/admin/reports/trainer">

const percent = (n: number | null) => (n === null ? "—" : `${n}%`)

async function Report({ searchParams }: Props) {
  const ctx = await getContext()
  const thisMonth = campusToday().slice(0, 7)
  const { month: asked } = await searchParams
  // The last twelve months can be picked; the table ends with that month.
  const choices = [thisMonth]
  while (choices.length < 12) choices.push(before(choices.at(-1)!))
  const last =
    typeof asked === "string" && choices.includes(asked) ? asked : thisMonth
  const months = [before(before(last)), before(last), last]
  // This month's payroll is not run yet.
  const payMonth = last === thisMonth ? before(last) : last
  const { rows, showPay } = await trainerReport(ctx, months, payMonth)
  const hoursNow = rows.reduce((n, r) => n + r.hours[2]!, 0)

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <MonthFilter
          value={last}
          months={choices.map((m) => ({
            value: m,
            label: formatDate(monthStart(m), {
              month: "long",
              year: "numeric",
            }),
          }))}
        />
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
                "Attendance % (3 months)": r.attendance ?? "",
                "Pass rate %": r.passRate ?? "",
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
            label={`Hours in ${short(last)}`}
            value={`${hoursNow} h`}
            icon={Clock}
            tone="ocean"
          />
          <StatCard
            label={`Leave days in ${last.slice(0, 4)}`}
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
                <TableHead className="text-right">Attendance</TableHead>
                <TableHead className="text-right">Pass rate</TableHead>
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
                    {percent(r.attendance)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {percent(r.passRate)}
                  </TableCell>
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
                    colSpan={showPay ? 10 : 9}
                    className="text-center text-muted-foreground"
                  >
                    No trainers with a login yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <p className="border-t p-3 text-xs text-muted-foreground">
            Attendance: students in the classes they taught in these three
            months. Pass rate: all published unit results of their batches.
          </p>
        </Card>
      </div>
    </>
  )
}

export default function TrainerReportPage(props: Props) {
  return (
    <>
      <PageHeader
        title="Trainer report"
        description="Hours from completed classes, attendance, pass rate and leave for each trainer."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Report {...props} />
      </Suspense>
    </>
  )
}
