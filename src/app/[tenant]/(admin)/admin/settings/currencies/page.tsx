import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { CurrenciesForm } from "@/components/settings/settings-forms"
import { fxToPkr } from "@/lib/mock/finance"
import { VISITING_WHT, taxSlabs } from "@/lib/mock/hr"

export const metadata: Metadata = { title: "Currencies & tax" }

export default function CurrenciesPage() {
  return (
    <>
      <PageHeader
        title="Currencies & tax"
        description="Exchange rates for PKR totals, and the tax table payroll uses."
      />
      <CurrenciesForm
        rates={[
          {
            code: "PKR",
            name: "Pakistani rupee",
            rate: fxToPkr.PKR,
            base: true,
          },
          { code: "SAR", name: "Saudi riyal", rate: fxToPkr.SAR, base: false },
          { code: "EUR", name: "Euro", rate: fxToPkr.EUR, base: false },
        ]}
        slabs={taxSlabs}
        withholding={VISITING_WHT}
      />
    </>
  )
}
