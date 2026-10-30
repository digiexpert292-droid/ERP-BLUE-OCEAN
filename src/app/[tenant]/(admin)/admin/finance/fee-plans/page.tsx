import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { FeePlansManager } from "@/components/finance/fee-plans-manager"
import { courses } from "@/lib/mock/academics"
import { feePlans, fxToPkr } from "@/lib/mock/finance"

export const metadata: Metadata = { title: "Fee plans" }

export default function FeePlansPage() {
  return (
    <>
      <PageHeader
        title="Fee plans"
        description={`Course prices in PKR, SAR or EUR with instalment schedules and late-fee rules. Totals across currencies use 1 SAR = ${fxToPkr.SAR} PKR and 1 EUR = ${fxToPkr.EUR} PKR.`}
      />
      <FeePlansManager
        initial={feePlans}
        courses={courses.map((c) => ({ id: c.id, code: c.code, name: c.name }))}
      />
    </>
  )
}
