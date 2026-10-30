"use client"

import { useState } from "react"
import { CheckCircle2, Download, Eye, Landmark, Printer } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { PayslipView, payrollTone, monthName } from "@/components/hr/payslip"
import { downloadText } from "@/lib/csv"
import { TEACHING_LOAD } from "@/lib/hr-rules"
import type { Employee, PayrollStatus, Payslip } from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"
import { TODAY } from "@/lib/time"

export function PayrollRunView({
  month,
  initialStatus,
  slips,
  employees,
}: {
  month: string
  initialStatus: PayrollStatus
  slips: Payslip[]
  employees: Employee[]
}) {
  const [status, setStatus] = useState(initialStatus)
  const [open, setOpen] = useState<Payslip | null>(null)
  const emp = (id: string) => employees.find((e) => e.id === id)!
  const total = (k: "gross" | "tax" | "net") =>
    slips.reduce((n, s) => n + s[k], 0)
  const other = slips.reduce(
    (n, s) => n + s.deductions.reduce((m, d) => m + d.amount, 0) - s.tax,
    0,
  )

  function bankFile() {
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const lines = [
      ["employee_id", "name", "account", "amount", "reference"],
      ...slips.map((s) => [
        s.employeeId,
        emp(s.employeeId).name,
        emp(s.employeeId).bank,
        s.net,
        s.number,
      ]),
    ]
    downloadText(
      `payroll-${month}-bank.csv`,
      lines.map((l) => l.map(cell).join(",")).join("\n"),
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={status} tone={payrollTone[status]} />
        <span className="text-sm text-muted-foreground">
          {slips.length} payslips · {monthName(month)}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={bankFile}>
            <Download /> Bank file (CSV)
          </Button>
          {status === "Draft" && (
            <Button
              onClick={() => {
                setStatus("Approved")
                toast.success("Payroll approved", {
                  description:
                    "Accounts can now pay salaries and mark the run paid. (Demo)",
                })
              }}
            >
              <CheckCircle2 /> Approve payroll
            </Button>
          )}
          {status === "Approved" && (
            <Button
              onClick={() => {
                setStatus("Paid")
                toast.success("Marked as paid", {
                  description: `${formatMoney(total("net"))} sent on ${TODAY}. Payslips emailed to everyone. (Demo)`,
                })
              }}
            >
              <Landmark /> Mark as paid
            </Button>
          )}
        </div>
      </div>

      <Card className="gap-0 py-0">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Basis</TableHead>
              <TableHead className="text-right">Gross</TableHead>
              <TableHead className="text-right">Tax</TableHead>
              <TableHead className="text-right">Other deductions</TableHead>
              <TableHead className="text-right">Net pay</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {slips.map((s) => {
              const e = emp(s.employeeId)
              const others =
                s.deductions.reduce((n, d) => n + d.amount, 0) - s.tax
              return (
                <TableRow key={s.number}>
                  <TableCell>
                    <PersonCell name={e.name} sub={e.designation} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.payBasis === "Hourly"
                      ? `${s.hours} h × ${formatMoney(s.rate!)}`
                      : s.hours !== undefined && s.hours > TEACHING_LOAD
                        ? `Salary + ${s.hours - TEACHING_LOAD} h extra`
                        : "Salary"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(s.gross)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(s.tax)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {others ? formatMoney(others) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(s.net)}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Payslip for ${e.name}`}
                      onClick={() => setOpen(s)}
                    >
                      <Eye />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2} className="font-semibold">
                Total
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatMoney(total("gross"))}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatMoney(total("tax"))}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatMoney(other)}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatMoney(total("net"))}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Payslip {open?.number}</DialogTitle>
          </DialogHeader>
          {open && (
            <div className="print-area max-h-[65vh] overflow-y-auto">
              <PayslipView
                slip={open}
                employee={emp(open.employeeId)}
                status={status}
              />
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => window.print()}>
              <Printer /> Print / PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
