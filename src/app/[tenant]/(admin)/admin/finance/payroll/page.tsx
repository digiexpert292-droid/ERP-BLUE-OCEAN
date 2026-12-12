import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { ArrowRight, Banknote, Landmark, Receipt, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { monthName, payrollTone } from "@/components/hr/payslip"
import { formatMoney } from "@/lib/format"
import { campusToday, formatDate } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { payrollRuns } from "@/server/modules/hr/payroll"

export const metadata: Metadata = { title: "Payroll" }

async function Payroll() {
  const ctx = await getContext()
  const month = campusToday().slice(0, 7)
  const runs = await payrollRuns(ctx)
  const current = runs.find((r) => r.month === month)
  const year = month.slice(0, 4)
  const paid = runs.filter(
    (r) => r.status === "Paid" && r.month.startsWith(year),
  )
  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button
          nativeButton={false}
          render={<Link href={`/admin/finance/payroll/${month}`} />}
        >
          Open {monthName(month)} <ArrowRight />
        </Button>
      </div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`${monthName(month)} net pay`}
          value={current ? formatMoney(current.net) : "—"}
          icon={Banknote}
          tone="ocean"
          hint={
            !current
              ? "not prepared yet"
              : current.status === "Draft"
                ? "draft — approve to pay"
                : current.status
          }
        />
        <StatCard
          label="People paid"
          value={String(current?.people ?? 0)}
          icon={Users}
        />
        <StatCard
          label="Tax withheld"
          value={formatMoney(current?.tax ?? 0)}
          icon={Receipt}
          hint="this month"
        />
        <StatCard
          label="Paid this year"
          value={formatMoney(paid.reduce((n, r) => n + r.net, 0))}
          icon={Landmark}
          tone="success"
          hint={`${paid.length} runs`}
        />
      </div>
      {runs.length ? (
        <Card className="gap-0 py-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">People</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Tax</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead>Paid on</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((r) => (
                <TableRow key={r.month}>
                  <TableCell>
                    <Link
                      href={`/admin/finance/payroll/${r.month}`}
                      className="font-medium hover:text-ocean-500 dark:hover:text-wave-400"
                    >
                      {monthName(r.month)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.people}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.gross)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.tax)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(r.net)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.paidOn ? formatDate(r.paidOn) : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={r.status}
                      tone={payrollTone[r.status]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <EmptyState
          title="No payroll runs yet"
          description="Open this month to prepare the first run."
        />
      )}
    </>
  )
}

export default function PayrollPage() {
  return (
    <>
      <PageHeader
        title="Payroll"
        description="Monthly salaries for staff and full-time trainers, hourly pay for visiting trainers from hours taught."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Payroll />
      </Suspense>
    </>
  )
}
