import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { BackButton } from "@/components/shared/profile-header"
import { PayrollRunView } from "@/components/hr/payroll-run"
import { monthName } from "@/components/hr/payslip"
import { SALARY_DAYS, TEACHING_LOAD } from "@/lib/hr-rules"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canDo } from "@/server/guards/guards"
import { emailReady } from "@/server/integrations/email"
import { payrollRun } from "@/server/modules/hr/payroll"

const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/finance/payroll/[month]">): Promise<Metadata> {
  const { month } = await params
  return { title: `Payroll ${isMonth(month) ? monthName(month) : month}` }
}

async function Content({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params
  const ctx = await getContext()
  const today = campusToday()
  if (!isMonth(month) || month > today.slice(0, 7)) notFound()
  const [run, canPrepare, canPay] = await Promise.all([
    payrollRun(ctx, month),
    canDo(ctx, "staff", "full"),
    canDo(ctx, "expenses", "full"),
  ])
  return (
    <>
      <div className="mb-4">
        <BackButton href="/admin/finance/payroll" label="Payroll" />
      </div>
      <PageHeader
        title={`Payroll · ${monthName(month)}`}
        description={`Salary plus contract allowances; full-time trainers get extra pay above ${TEACHING_LOAD} h; visiting trainers are paid hours × rate (10% withholding). Unpaid leave is deducted at salary ÷ ${SALARY_DAYS} per day; someone who joined during the month is paid from their joining date.`}
      />
      <PayrollRunView
        month={month}
        status={run?.status ?? null}
        slips={run?.payslips ?? []}
        employees={run?.employees ?? []}
        today={today}
        canPrepare={canPrepare}
        canPay={canPay}
        emailOn={emailReady()}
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
