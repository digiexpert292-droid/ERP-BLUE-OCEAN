"use client"

import { useState } from "react"
import { FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ChoiceField } from "@/components/shared/choice-field"
import { PrintButton } from "@/components/shared/print-button"
import { Letterhead } from "@/components/exams/letterhead"
import { formatMoney } from "@/lib/format"
import { formatDate } from "@/lib/time"

export type TaxYear = {
  /** "2025-26" */
  label: string
  months: number
  gross: number
  tax: number
}

/**
 * Yearly salary and tax-deducted certificate (July–June). Figures are worked
 * out on the server with `taxCertificate`; this only shows and prints them.
 */
export function TaxCertificateButton({
  employee,
  years,
  issuedOn,
}: {
  employee: { id: string; name: string; designation: string; cnic?: string }
  years: TaxYear[]
  issuedOn: string
}) {
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState(years[0]?.label ?? "")
  const year = years.find((y) => y.label === label)

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FileText /> Tax certificate
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Tax certificate</DialogTitle>
          </DialogHeader>
          <ChoiceField
            id="tax-year"
            label="Tax year"
            value={label}
            options={years.map((y) => ({
              value: y.label,
              label: `July ${y.label.slice(0, 4)} – June 20${y.label.slice(5)}`,
            }))}
            onChange={setLabel}
          />
          {year && (
            <div
              id="tax-certificate"
              className="overflow-hidden rounded-lg border bg-white text-sm text-navy-900"
            >
              <Letterhead
                title="Salary & tax certificate"
                sub={`${employee.id} · ${year.label}`}
              />
              <div className="grid gap-4 p-5">
                <p>
                  This is to certify that <strong>{employee.name}</strong> (
                  {employee.designation}) was paid the salary below during the
                  tax year July {year.label.slice(0, 4)} – June 20
                  {year.label.slice(5)}, and that income tax was deducted at
                  source and deposited with the government.
                </p>
                <dl className="grid grid-cols-3 gap-3 rounded-md border p-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Months paid
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {year.months}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Gross salary
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {formatMoney(year.gross)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">
                      Tax deducted
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {formatMoney(year.tax)}
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  Only paid payroll months are included. Issued{" "}
                  {formatDate(issuedOn)}.
                </p>
                <div className="mt-6 flex justify-end">
                  <p className="border-t pt-1 text-xs">Accounts Officer</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <PrintButton targetId="tax-certificate" />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
