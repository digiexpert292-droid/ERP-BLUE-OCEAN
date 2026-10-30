import type { Metadata } from "next"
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
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { monthName, payrollTone } from "@/components/hr/payslip"
import { payrollRuns, runTotals } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

export const metadata: Metadata = { title: "Payroll" }

export default function PayrollPage() {
  const current = payrollRuns.at(-1)!
  const t = runTotals(current)
  const paid = payrollRuns.filter((r) => r.status === "Paid")
  return (
    <>
      <PageHeader
        title="Payroll"
        description="Monthly salaries for staff and full-time trainers, hourly pay for visiting trainers from hours taught."
        actions={
          <Button
            nativeButton={false}
            render={<Link href={`/admin/finance/payroll/${current.month}`} />}
          >
            Open {monthName(current.month)} <ArrowRight />
          </Button>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`${monthName(current.month)} net pay`}
          value={formatMoney(t.net)}
          icon={Banknote}
          tone="ocean"
          hint={
            current.status === "Draft"
              ? "draft — approve to pay"
              : current.status
          }
        />
        <StatCard label="People paid" value={String(t.people)} icon={Users} />
        <StatCard
          label="Tax withheld"
          value={formatMoney(t.tax)}
          icon={Receipt}
          hint="this month"
        />
        <StatCard
          label="Paid this year"
          value={formatMoney(paid.reduce((n, r) => n + runTotals(r).net, 0))}
          icon={Landmark}
          tone="success"
          hint={`${paid.length} runs`}
        />
      </div>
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
            {[...payrollRuns].reverse().map((r) => {
              const x = runTotals(r)
              return (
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
                    {x.people}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(x.gross)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(x.tax)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(x.net)}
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
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}
