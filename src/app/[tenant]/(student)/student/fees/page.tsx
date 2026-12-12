import type { Metadata } from "next"
import { Suspense } from "react"
import { Landmark } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { PayOnlineButton } from "@/components/finance/student-fees"
import { StudentFeesView } from "@/components/finance/student-fees-view"
import { formatMoney } from "@/lib/format"
import { TenantText } from "@/components/layout/tenant-provider"
import { getContext } from "@/server/context/context"
import { ownStudentFees } from "@/server/modules/fees/stats"

export const metadata: Metadata = { title: "Fees" }

async function Fees() {
  const [fees] = await ownStudentFees(await getContext())
  if (!fees)
    return (
      <EmptyState
        title="No student record"
        description="Your account is not linked to a student record yet. Ask the front desk."
      />
    )
  return (
    <>
      {fees.nextDue && (
        <div className="mb-4 flex justify-end">
          <PayOnlineButton
            amount={formatMoney(fees.nextDue.amount, fees.nextDue.currency)}
          />
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <StudentFeesView fees={fees} />
        </div>
        <Card className="h-fit">
          <CardContent className="grid gap-3 text-sm">
            <SectionTitle
              title="Pay by bank transfer"
              description="Write your student ID in the transfer note."
            />
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <Landmark className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <dl className="grid gap-1">
                <dt className="text-xs text-muted-foreground">Account title</dt>
                <dd className="font-medium">
                  <TenantText field="bankTitle" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">Bank</dt>
                <dd>
                  <TenantText field="bankName" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">IBAN</dt>
                <dd className="font-mono text-xs">
                  <TenantText field="iban" />
                </dd>
                <dt className="mt-1 text-xs text-muted-foreground">
                  Reference
                </dt>
                <dd className="font-mono">{fees.studentNo}</dd>
              </dl>
            </div>
            <p className="text-xs text-muted-foreground">
              A late fee is added after the grace days past a due date. Ask
              Accounts if you need a payment plan.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function StudentFeesPage() {
  return (
    <>
      <PageHeader
        title="Fees"
        description="Your invoices, instalments and receipts."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Fees />
      </Suspense>
    </>
  )
}
