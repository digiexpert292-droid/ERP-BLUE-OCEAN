import type { Metadata } from "next"
import { Suspense } from "react"
import { Users } from "lucide-react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { StudentFeesView } from "@/components/finance/student-fees-view"
import { getContext } from "@/server/context/context"
import { ownStudentFees } from "@/server/modules/fees/stats"

export const metadata: Metadata = { title: "Fees" }

async function ChildrenFees() {
  const children = await ownStudentFees(await getContext())
  if (!children.length)
    return (
      <EmptyState
        icon={Users}
        title="No children linked"
        description="Ask the front desk to link your children and turn on parent portal access."
      />
    )
  return (
    <div className="grid gap-10">
      {children.map((c) => (
        <section key={c.studentId} className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{c.name}</h2>
            <span className="font-mono text-xs text-muted-foreground">
              {c.studentNo}
            </span>
            <StatusBadge status={c.status} />
          </div>
          <StudentFeesView fees={c} />
        </section>
      ))}
    </div>
  )
}

export default function ParentFeesPage() {
  return (
    <>
      <PageHeader
        title="Fees"
        description="Your children's invoices, instalments and receipts. Pay by bank transfer with the student ID as reference."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <ChildrenFees />
      </Suspense>
    </>
  )
}
