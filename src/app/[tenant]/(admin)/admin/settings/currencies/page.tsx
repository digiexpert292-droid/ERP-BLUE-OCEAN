import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { PayrollTaxTable } from "@/components/settings/settings-forms"
import { VISITING_WHT, taxSlabs } from "@/lib/hr-rules"

export const metadata: Metadata = { title: "Payroll tax" }

export default function PayrollTaxPage() {
  return (
    <>
      <PageHeader
        title="Payroll tax"
        description="Fees and salaries are in Pakistani rupees (PKR). This is the tax table payroll uses."
      />
      <PayrollTaxTable slabs={taxSlabs} withholding={VISITING_WHT} />
    </>
  )
}
