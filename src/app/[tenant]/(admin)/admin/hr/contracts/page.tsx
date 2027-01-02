import type { Metadata } from "next"
import { Suspense } from "react"
import { FileClock, FileWarning, FileX2, Files } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { ContractsTable } from "@/components/hr/contracts-table"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { canDo, isAdmin } from "@/server/guards/guards"
import { listContracts } from "@/server/modules/hr/contracts"

export const metadata: Metadata = { title: "Contracts" }

async function Contracts() {
  const ctx = await getContext()
  const today = campusToday()
  const [rows, canEdit, canDelete] = await Promise.all([
    listContracts(ctx),
    canDo(ctx, "staff", "full"),
    canAdminDelete(ctx, "staff"),
  ])
  const count = (state: string) => rows.filter((r) => r.state === state).length
  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Contracts"
          value={String(rows.length - count("No contract"))}
          icon={Files}
        />
        <StatCard
          label="Ending in 90 days"
          value={String(count("Ending soon"))}
          icon={FileClock}
          tone="warning"
        />
        <StatCard
          label="Expired"
          value={String(count("Expired"))}
          icon={FileX2}
          tone="danger"
        />
        <StatCard
          label="No contract yet"
          value={String(count("No contract"))}
          icon={FileWarning}
          tone="ocean"
          hint={`${rows.filter((r) => r.kind && !r.fileKey).length} without a signed copy`}
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <ContractsTable
            rows={rows}
            today={today}
            canEdit={canEdit}
            canDelete={canDelete}
            lockedId={isAdmin(ctx) ? undefined : ctx.viewer?.membershipId}
          />
        </CardContent>
      </Card>
    </>
  )
}

export default function ContractsPage() {
  return (
    <>
      <PageHeader
        title="Contracts"
        description="Employment terms payroll uses: pay, allowances, leave and the signed copy."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Contracts />
      </Suspense>
    </>
  )
}
