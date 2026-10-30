import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { PayrollRunView } from "@/components/hr/payroll-run"
import { monthName } from "@/components/hr/payslip"
import {
  ALLOWANCES,
  TEACHING_LOAD,
  employees,
  payrollRuns,
  runFor,
} from "@/lib/mock/hr"
import { formatMoney } from "@/lib/format"

export function generateStaticParams() {
  return payrollRuns.map((r) => ({ month: r.month }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/finance/payroll/[month]">): Promise<Metadata> {
  const { month } = await params
  return { title: `Payroll ${runFor(month) ? monthName(month) : month}` }
}

async function Content({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params
  const run = runFor(month)
  if (!run) notFound()
  return (
    <>
      <div className="mb-4">
        <BackButton href="/admin/finance/payroll" label="Payroll" />
      </div>
      <PageHeader
        title={`Payroll · ${monthName(month)}`}
        description={`Salary + ${formatMoney(ALLOWANCES)} allowance; full-time trainers get extra pay above ${TEACHING_LOAD} h; visiting trainers are paid hours × rate (10% withholding). Unpaid leave is deducted at salary ÷ 26 per day.`}
      />
      <PayrollRunView
        month={month}
        initialStatus={run.status}
        slips={run.payslips}
        employees={employees}
      />
    </>
  )
}

export default function PayrollMonthPage({
  params,
}: PageProps<"/[tenant]/admin/finance/payroll/[month]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}
