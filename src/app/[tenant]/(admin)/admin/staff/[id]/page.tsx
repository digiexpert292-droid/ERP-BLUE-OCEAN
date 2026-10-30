import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Briefcase, Building2, Mail, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { staff, staffById } from "@/lib/mock/people"
import { users } from "@/lib/mock/users"
import { employeeById, payslipsFor } from "@/lib/mock/hr"
import { PayslipsList } from "@/components/hr/payslips-list"
import {
  AttendanceTab,
  ContractTab,
  LeaveTab,
} from "@/components/hr/profile-tabs"
import { roles } from "@/lib/rbac"

export function generateStaticParams() {
  return staff.map((s) => ({ id: s.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/staff/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: staffById(id)?.name ?? "Staff" }
}

async function StaffProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const s = staffById(id)
  if (!s) notFound()
  const account = users.find((u) => u.email === s.email)
  const role = account
    ? roles.find((r) => r.key === account.role)?.label
    : undefined

  return (
    <>
      <ProfileHeader
        backHref="/admin/staff"
        backLabel="Staff"
        avatar
        title={s.name}
        subtitle={`${s.designation} · ${s.department}`}
        badges={
          <StatusBadge
            status={s.status}
            tone={s.status === "On leave" ? "warning" : undefined}
          />
        }
        meta={[
          { icon: Mail, label: s.email },
          { icon: Phone, label: s.phone },
          { icon: Building2, label: s.department },
          { icon: Briefcase, label: `Since ${s.joined}` },
        ]}
        actions={<Button>Edit</Button>}
      />
      <Tabs defaultValue="profile">
        <TabsList className="mb-4">
          <TabsTrigger value="profile" className="px-3">
            Profile
          </TabsTrigger>
          <TabsTrigger value="contract" className="px-3">
            Contract
          </TabsTrigger>
          <TabsTrigger value="attendance" className="px-3">
            Attendance
          </TabsTrigger>
          <TabsTrigger value="leave" className="px-3">
            Leave
          </TabsTrigger>
          <TabsTrigger value="payslips" className="px-3">
            Payslips
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <Card>
            <CardContent>
              <SectionTitle title="Profile & system access" />
              <InfoList
                columns={3}
                items={[
                  { label: "Full name", value: s.name },
                  { label: "Designation", value: s.designation },
                  { label: "Department", value: s.department },
                  { label: "Email", value: s.email },
                  { label: "Phone", value: s.phone },
                  { label: "System role", value: role ?? "No login" },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="contract">
          <ContractTab employeeId={s.id} />
        </TabsContent>
        <TabsContent value="attendance">
          <AttendanceTab employeeId={s.id} />
        </TabsContent>
        <TabsContent value="leave">
          <LeaveTab employeeId={s.id} />
        </TabsContent>
        <TabsContent value="payslips">
          <PayslipsList
            employee={employeeById(s.id)!}
            slips={payslipsFor(s.id)}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}

// The record is read from the URL, so it streams in behind a skeleton and
// client navigation to this page stays instant.
export default function StaffProfilePage({
  params,
}: PageProps<"/[tenant]/admin/staff/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StaffProfilePageContent params={params} />
    </Suspense>
  )
}
