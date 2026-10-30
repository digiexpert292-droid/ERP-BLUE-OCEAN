import type { Metadata } from "next"
import { Briefcase, CalendarClock, Plus, UserCheck, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { StaffTable } from "@/components/people/staff-table"
import { staff } from "@/lib/mock/people"

export const metadata: Metadata = { title: "Staff" }

export default function StaffPage() {
  return (
    <>
      <PageHeader
        title="Staff"
        description="Office, academic, accounts, front desk and HR team members."
        actions={
          <Button>
            <Plus /> Add staff member
          </Button>
        }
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
          value="1"
          icon={CalendarClock}
          tone="danger"
          hint="within 30 days"
        />
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <StaffTable data={staff} />
        </CardContent>
      </Card>
    </>
  )
}
