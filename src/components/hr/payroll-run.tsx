"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CheckCircle2,
  Download,
  Eye,
  Landmark,
  Printer,
  RefreshCw,
  TriangleAlert,
  Undo2,
} from "lucide-react"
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
import type { EndedContract } from "@/server/modules/hr/payroll"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/shared/empty-state"
import {
  TEACHING_LOAD,
  type Employee,
  type PayrollStatus,
  type Payslip,
} from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import {
  approvePayroll,
  markPayrollPaid,
  preparePayroll,
  reopenPayroll,
} from "@/server/modules/hr/actions"

/**
 * One month's run. HR prepares (again while Draft) and approves; Accounts
 * marks it paid, which posts the journal entry and emails the payslips.
 */
export function PayrollRunView({
  month,
  status,
  slips,
  employees,
  today,
  canPrepare,
  canPay,
  emailOn,
  ended,
  ownRun,
}: {
  month: string
  status: PayrollStatus | null
  slips: Payslip[]
  employees: Employee[]
  today: string
  canPrepare: boolean
  canPay: boolean
  /** Whether payslips go out by email when the run is paid. */
  emailOn: boolean
  /** People still here whose contract has ended; approval waits for them. */
  ended: EndedContract[]
  /** The viewer's own payslip is in this run, so an admin approves it. */
  ownRun: boolean
}) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const [open, setOpen] = useState<Payslip | null>(null)
  const [paying, setPaying] = useState(false)
  const [paidOn, setPaidOn] = useState(today)
  const unknown: Employee = {
    id: "",
    name: "Former staff",
    kind: "Staff",
    designation: "",
    department: "",
    payBasis: "Monthly",
    allowances: 0,
    hasContract: false,
    joined: "",
    status: "",
    bank: "",
    recordId: "",
    href: "",
  }
  const emp = (id: string) => employees.find((e) => e.id === id) ?? unknown

  function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    message: string,
  ) {
    start(async () => {
      const r = await action()
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(message)
      setPaying(false)
      router.refresh()
    })
  }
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
        s.bank || emp(s.employeeId).bank,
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
        {status && <StatusBadge status={status} tone={payrollTone[status]} />}
        <span className="text-sm text-muted-foreground">
          {slips.length} payslips · {monthName(month)}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {slips.length > 0 && (
            <Button variant="outline" onClick={bankFile}>
              <Download /> Bank file (CSV)
            </Button>
          )}
          {canPrepare && (!status || status === "Draft") && (
            <Button
              variant={status ? "outline" : "default"}
              disabled={busy}
              onClick={() =>
                run(
                  () => preparePayroll({ month }),
                  status ? "Payroll prepared again" : "Payroll prepared",
                )
              }
            >
              <RefreshCw /> {status ? "Prepare again" : "Prepare payroll"}
            </Button>
          )}
          {canPrepare && status === "Draft" && slips.length > 0 && (
            <Button
              disabled={busy || ownRun || ended.length > 0}
              onClick={() =>
                run(
                  () => approvePayroll({ month }),
                  "Payroll approved; Accounts can now pay it",
                )
              }
            >
              <CheckCircle2 /> Approve payroll
            </Button>
          )}
          {canPrepare && status === "Approved" && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                run(
                  () => reopenPayroll({ month }),
                  "Payroll is a draft again; prepare it again after your changes",
                )
              }
            >
              <Undo2 /> Send back to draft
            </Button>
          )}
          {canPay && status === "Approved" && (
            <Button disabled={busy} onClick={() => setPaying(true)}>
              <Landmark /> Mark as paid
            </Button>
          )}
        </div>
      </div>

      {status === "Draft" && ended.length > 0 && (
        <div
          role="alert"
          className="mb-4 flex gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <TriangleAlert className="size-5 shrink-0 text-warning" />
          <div>
            <p className="font-medium">
              {ended.length === 1
                ? "A contract has ended"
                : `${ended.length} contracts have ended`}
              . Settle {ended.length === 1 ? "it" : "them"} before approving.
            </p>
            <ul className="my-1 list-disc pl-5">
              {ended.map((e) => (
                <li key={e.href}>
                  <Link href={e.href} className="font-medium underline">
                    {e.name}
                  </Link>{" "}
                  — ended {formatDate(e.end)}; not paid after that day
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground">
              <Link href="/admin/hr/contracts" className="underline">
                Renew the contract
              </Link>
              , or edit the person: set them Inactive with their last working
              day. Then press Prepare again.
            </p>
          </div>
        </div>
      )}
      {status === "Draft" && canPrepare && ownRun && (
        <p className="mb-4 rounded-lg border bg-muted/40 p-4 text-sm">
          Your own payslip is in this payroll, so an admin has to approve it.
        </p>
      )}

      {!slips.length && (
        <EmptyState
          title={status ? "No payslips in this run" : "Not prepared yet"}
          description="Payroll uses each person's contract, hours taught, unpaid leave and absent days. Someone who joined or left during the month is paid for the days they worked."
        />
      )}

      {slips.length > 0 && (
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
                          ? `Salary + ${Math.round((s.hours - TEACHING_LOAD) * 10) / 10} h extra`
                          : "Salary"}
                      {(s.from || s.to) && (
                        <span className="block text-xs">
                          {s.from && `from ${formatDate(s.from)}`}
                          {s.to && ` until ${formatDate(s.to)}`}
                        </span>
                      )}
                      {[...s.earnings, ...s.deductions]
                        .filter((l) => l.forMonth)
                        .map((l) => (
                          <span key={l.label} className="block text-xs">
                            {l.label}
                          </span>
                        ))}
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
      )}

      <Dialog open={paying} onOpenChange={setPaying}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark {monthName(month)} as paid</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {formatMoney(total("net"))} net to {slips.length} people. This posts
            the salaries entry to the books
            {emailOn
              ? " and emails everyone their payslip"
              : "; everyone can see their payslip in their portal"}
            . A paid run can&apos;t be changed.
          </p>
          <Field>
            <FieldLabel htmlFor="paid-on">Paid on</FieldLabel>
            <Input
              id="paid-on"
              type="date"
              max={today}
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !paidOn}
              onClick={() =>
                run(
                  () => markPayrollPaid({ month, paidOn }),
                  emailOn
                    ? "Payroll marked paid; payslips are being emailed"
                    : "Payroll marked paid; payslips are in each person's portal",
                )
              }
            >
              Mark as paid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                status={status ?? "Draft"}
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
