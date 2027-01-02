import { amountInWords } from "@/components/finance/shared"
import type { Employee, PayrollStatus, Payslip } from "@/lib/hr-rules"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"
import { TenantLogo, TenantText } from "@/components/layout/tenant-provider"

export { payrollTone } from "@/components/hr/hr-tones"

export const monthName = (month: string) =>
  formatDate(`${month}-01`, { month: "long", year: "numeric" })

/** Printable payslip; wrap in `.print-area` (dialog) or print by element id. */
export function PayslipView({
  slip,
  employee: e,
  status,
}: {
  slip: Payslip
  employee: Employee
  status: PayrollStatus
}) {
  const deductions = slip.deductions.reduce((n, d) => n + d.amount, 0)
  return (
    <div className="payslip mx-auto w-full max-w-2xl overflow-hidden rounded-xl bg-white text-sm text-navy-900 shadow-sm ring-1 ring-black/10">
      <div className="flex items-center gap-3 bg-gradient-to-r from-navy-900 to-navy-700 px-5 py-4 text-white">
        <TenantLogo size={40} className="size-10 rounded-lg bg-white p-1" />
        <div className="min-w-0 leading-tight">
          <p className="font-display text-base font-bold tracking-wide">
            <TenantText field="wordmark" />
          </p>
          <p className="text-[10px] tracking-[0.18em] text-wave-400 uppercase">
            <TenantText field="subline" />
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs tracking-wider text-white/70 uppercase">
            Payslip · {monthName(slip.month)}
          </p>
          <p className="font-mono text-sm font-semibold">{slip.number}</p>
        </div>
      </div>
      <div className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-3">
        {[
          ["Name", e.name],
          ["Department", e.department],
          ["Designation", e.designation],
          [
            "Pay basis",
            e.payBasis === "Hourly" ? "Hourly (visiting)" : "Monthly salary",
          ],
          ["Bank", slip.bank || e.bank || "Not on file"],
          [
            slip.hours !== undefined ? "Hours taught" : "Days worked",
            slip.hours !== undefined
              ? `${slip.hours} h`
              : slip.daysWorked !== undefined
                ? `${slip.daysWorked}${slip.late ? ` (${slip.late} late)` : ""}`
                : slip.from || slip.to
                  ? [
                      slip.from && `From ${formatDate(slip.from)}`,
                      slip.to && `Until ${formatDate(slip.to)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Full month",
          ],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="truncate font-medium">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid border-t sm:grid-cols-2">
        <div className="sm:border-r">
          <p className="bg-gray-50 px-5 py-2 text-xs font-medium text-gray-500">
            Earnings
          </p>
          <ul>
            {slip.earnings.map((l) => (
              <li
                key={l.label}
                className="flex justify-between gap-3 border-t px-5 py-2"
              >
                <span>{l.label}</span>
                <span className="tabular-nums">{formatMoney(l.amount)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t px-5 py-2 font-semibold">
              <span>Gross</span>
              <span className="tabular-nums">{formatMoney(slip.gross)}</span>
            </li>
          </ul>
        </div>
        <div>
          <p className="bg-gray-50 px-5 py-2 text-xs font-medium text-gray-500">
            Deductions
          </p>
          <ul>
            {slip.deductions.map((l) => (
              <li
                key={l.label}
                className="flex justify-between gap-3 border-t px-5 py-2"
              >
                <span>{l.label}</span>
                <span className="tabular-nums">{formatMoney(l.amount)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t px-5 py-2 font-semibold">
              <span>Total deductions</span>
              <span className="tabular-nums">{formatMoney(deductions)}</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-t bg-wave-50 px-5 py-4">
        <div>
          <p className="text-xs text-gray-500">Net pay</p>
          <p className="text-xl font-semibold tabular-nums">
            {formatMoney(slip.net)}
          </p>
          <p className="text-xs text-gray-600 first-letter:uppercase">
            {amountInWords(slip.net, "PKR")}
          </p>
        </div>
        <p className="text-xs text-gray-500">
          {status === "Paid" ? "Paid to bank account" : `Status: ${status}`}
        </p>
      </div>
      <p className="border-t px-5 py-2 text-[10px] text-gray-400">
        Computer-generated payslip. Tax uses the built-in slabs until confirmed
        by the institute&apos;s tax adviser.
      </p>
    </div>
  )
}
