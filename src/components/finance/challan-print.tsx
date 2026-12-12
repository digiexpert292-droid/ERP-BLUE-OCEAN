import { Letterhead } from "@/components/exams/letterhead"
import { formatMoney, type Currency } from "@/lib/format"
import { formatDate } from "@/lib/time"

export type BankDetails = { title: string; bank: string; iban: string }

/** What a printed challan needs. */
export type PrintableChallan = {
  number: string
  studentName: string
  studentNo: string
  classLabel: string
  period: string
  lines: { head: string; amount: number }[]
  currency: Currency
  amount: number
  lateFee: number
  dueOn: string
  validUntil: string
}

const copies = ["Bank copy", "Institute copy", "Student copy"]

/** The 3-copy bank fee voucher; side by side when printed (A4 landscape), stacked on small screens. */
export function ChallanPrint({
  challan,
  bank,
  id,
}: {
  challan: PrintableChallan
  bank: BankDetails
  id?: string
}) {
  return (
    <div
      id={id}
      className="grid gap-3 bg-white text-slate-900 md:grid-cols-3 print:grid-cols-3"
    >
      {copies.map((copy) => (
        <section
          key={copy}
          className="overflow-hidden rounded-md border border-slate-300 text-xs"
        >
          <Letterhead title={copy} sub={challan.number} />
          <div className="grid gap-2 p-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 [&_dt]:text-slate-500">
              <dt>Account title</dt>
              <dd className="font-medium">{bank.title}</dd>
              <dt>Bank</dt>
              <dd>{bank.bank}</dd>
              <dt>IBAN</dt>
              <dd className="font-mono">{bank.iban}</dd>
            </dl>
            <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 border-t pt-2 [&_dt]:text-slate-500">
              <dt>Student</dt>
              <dd className="font-medium">
                {challan.studentName} ({challan.studentNo})
              </dd>
              <dt>Batch</dt>
              <dd>{challan.classLabel}</dd>
              <dt>Fee for</dt>
              <dd>{challan.period}</dd>
            </dl>
            <table className="w-full border-t">
              <tbody>
                {challan.lines.map((l) => (
                  <tr key={l.head}>
                    <td className="py-0.5">{l.head}</td>
                    <td className="py-0.5 text-end tabular-nums">
                      {formatMoney(l.amount, challan.currency)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t font-semibold">
                  <td className="py-1">
                    Payable by {formatDate(challan.dueOn)}
                  </td>
                  <td className="py-1 text-end tabular-nums">
                    {formatMoney(challan.amount, challan.currency)}
                  </td>
                </tr>
                {challan.lateFee > 0 && (
                  <tr>
                    <td className="py-0.5">After due date</td>
                    <td className="py-0.5 text-end tabular-nums">
                      {formatMoney(
                        challan.amount + challan.lateFee,
                        challan.currency,
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="text-[10px] text-slate-500">
              Not accepted after {formatDate(challan.validUntil)}. Ask the fee
              office for a new challan.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4 text-[10px] text-slate-500">
              <p className="border-t pt-1">Depositor</p>
              <p className="border-t pt-1">Bank stamp</p>
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}
