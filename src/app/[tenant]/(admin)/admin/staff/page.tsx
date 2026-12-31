import type { Metadata } from "next"
import { Suspense } from "react"
import { Briefcase, CalendarClock, UserCheck, Users } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { AddStaffButton } from "@/components/people/staff-forms"
import { StaffTable } from "@/components/people/staff-table"
import { getContext } from "@/server/context/context"
import { officeRoleChoices } from "@/server/modules/access/members"
import { listStaff } from "@/server/modules/staff/staff"

export const metadata: Metadata = { title: "Staff" }

async function Staff() {
  const ctx = await getContext()
  const [staff, loginRoles] = await Promise.all([
    listStaff(ctx),
    officeRoleChoices(ctx),
  ])

  return (
    <>
      <PageHeader
        title="Staff"
        description="Office, academic, accounts, front desk and HR team members."
        actions={<AddStaffButton loginRoles={loginRoles} />}
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Staff" value={String(staff.length)} icon={Users} />
        <StatCard
          label="Active"
          value={String(staff.filter((s) => s.status === "Active").length)}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="On leave"
          value={String(staff.filter((s) => s.status === "On leave").length)}
          icon={Briefcase}
          tone="warning"
        />
        <StatCard
          label="Contracts ending soon"
          value={String(staff.filter((s) => s.endingSoon).length)}
          icon={CalendarClock}
          tone="danger"
          hint="within 30 days"
        />
      </div>
      {staff.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No staff yet"
          description="Add your office, academic, accounts, front desk and HR team."
        />
      ) : (
        <Card className="gap-0 py-0">
          <CardContent className="p-4">
            <StaffTable data={staff} />
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default function StaffPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Staff />
    </Suspense>
  )
}
