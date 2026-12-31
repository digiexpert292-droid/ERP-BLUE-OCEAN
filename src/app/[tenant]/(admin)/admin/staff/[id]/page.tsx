import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { Briefcase, Building2, Mail, Phone, UserRoundX } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  EditStaffButton,
  GiveStaffLoginButton,
} from "@/components/people/staff-forms"
import { InviteLinkButton } from "@/components/access/invite-link-button"
import { PayslipsList } from "@/components/hr/payslips-list"
import { AttendanceTab, LeaveTab } from "@/components/hr/profile-tabs"
import { formatMoney } from "@/lib/format"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { DeleteButton } from "@/components/shared/delete-button"
import { deleteStaff } from "@/server/modules/staff/actions"
import { canManageAccess } from "@/server/guards/guards"
import { officeRoleChoices } from "@/server/modules/access/members"
import { personHr } from "@/server/modules/hr/person"
import { getStaffMember } from "@/server/modules/staff/staff"

export const metadata: Metadata = { title: "Staff" }

async function StaffProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getContext()
  const s = await getStaffMember(ctx, id)
  if (!s) notFound()
  const canDelete = await canAdminDelete(ctx, "staff")
  const [hr, canGiveLogin] = await Promise.all([
    personHr(ctx, s.userId),
    canManageAccess(ctx),
  ])
  const loginRoles =
    canGiveLogin && s.noLogin ? await officeRoleChoices(ctx) : []
  const notOnHr = (
    <EmptyState
      icon={UserRoundX}
      title="Not on HR"
      description="Inactive staff leave attendance, leave and payroll."
    />
  )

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
            tone={
              s.status === "On leave"
                ? "warning"
                : s.status === "Invited"
                  ? "info"
                  : undefined
            }
          />
        }
        meta={[
          { icon: Mail, label: s.email },
          { icon: Phone, label: s.phone },
          { icon: Building2, label: s.department },
          { icon: Briefcase, label: `Since ${s.joined}` },
        ]}
        actions={
          <>
            {s.noLogin && canGiveLogin && s.status !== "Inactive" && (
              <GiveStaffLoginButton
                staffId={s.id}
                name={s.name}
                loginRoles={loginRoles}
              />
            )}
            {s.status === "Invited" && canGiveLogin && s.userId && (
              <InviteLinkButton userId={s.userId} />
            )}
            {canDelete && (
              <DeleteButton
                what="staff member"
                name={s.name}
                remove={deleteStaff.bind(null, { id: s.id })}
                after="/admin/staff"
              />
            )}
            <EditStaffButton
              member={{
                id: s.id,
                name: s.name,
                designation: s.designation,
                department: s.department,
                email: s.email,
                phone: s.phone,
                joined: s.form.joined,
                contractEnd: s.form.contractEnd,
                salary: s.form.salary,
                status: s.form.employment,
              }}
            />
          </>
        }
      />
      <Tabs defaultValue="profile">
        <TabsList className="mb-4">
          {["Profile", "Contract", "Attendance", "Leave", "Payslips"].map(
            (t) => (
              <TabsTrigger key={t} value={t.toLowerCase()} className="px-3">
                {t}
              </TabsTrigger>
            ),
          )}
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
                  { label: "System role", value: s.login },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="contract">
          <Card>
            <CardContent>
              <SectionTitle
                title="Contract"
                description="Terms used by payroll."
                action={
                  <StatusBadge
                    status={
                      !s.contractEnd
                        ? "Permanent"
                        : s.endingSoon
                          ? "Ending soon"
                          : "Active"
                    }
                    tone={s.endingSoon ? "warning" : "success"}
                  />
                }
              />
              <InfoList
                columns={3}
                items={[
                  { label: "Joined on", value: s.joined },
                  {
                    label: "Contract ends",
                    value: s.contractEnd || "Permanent",
                  },
                  { label: "Monthly salary", value: formatMoney(s.salary) },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="attendance">
          {hr ? <AttendanceTab days={hr.attendance} /> : notOnHr}
        </TabsContent>
        <TabsContent value="leave">
          {hr ? (
            <LeaveTab balances={hr.balances} requests={hr.leave} />
          ) : (
            notOnHr
          )}
        </TabsContent>
        <TabsContent value="payslips">
          {hr ? (
            <PayslipsList employee={hr.employee} slips={hr.payslips} />
          ) : (
            notOnHr
          )}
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
