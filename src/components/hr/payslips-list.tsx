"use client"

import { useState } from "react"
import { Eye, Printer } from "lucide-react"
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
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/shared/status-badge"
import { PayslipView, monthName, payrollTone } from "@/components/hr/payslip"
import type { Employee, PayrollStatus, Payslip } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"

/** One person's payslips with a printable view (admin profiles and trainer portal). */
export function PayslipsList({
  employee,
  slips,
}: {
  employee: Employee
  slips: (Payslip & { status: PayrollStatus })[]
}) {
  const [open, setOpen] = useState<(typeof slips)[number] | null>(null)
  return (
    <Card className="gap-0 py-0">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead>Basis</TableHead>
            <TableHead className="text-right">Gross</TableHead>
            <TableHead className="text-right">Net pay</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {slips.map((s) => (
            <TableRow key={s.number}>
              <TableCell className="font-medium">
                {monthName(s.month)}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {s.payBasis === "Hourly"
                  ? `${s.hours} h × ${formatMoney(s.rate!)}`
                  : s.hours !== undefined
                    ? `Salary · ${s.hours} h taught`
                    : "Monthly salary"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatMoney(s.gross)}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatMoney(s.net)}
              </TableCell>
              <TableCell>
                <StatusBadge status={s.status} tone={payrollTone[s.status]} />
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`View ${monthName(s.month)} payslip`}
                  onClick={() => setOpen(s)}
                >
                  <Eye />
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {!slips.length && (
            <TableRow>
              <TableCell
                colSpan={6}
                className="text-center text-muted-foreground"
              >
                No payslips yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Payslip {open?.number}</DialogTitle>
          </DialogHeader>
          {open && (
            <div className="print-area max-h-[65vh] overflow-y-auto">
              <PayslipView
                slip={open}
                employee={employee}
                status={open.status}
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
    </Card>
  )
}
