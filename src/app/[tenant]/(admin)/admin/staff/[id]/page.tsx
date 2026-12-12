import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import {
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  Mail,
  Phone,
  ReceiptText,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { EditStaffButton } from "@/components/people/staff-forms"
import { formatMoney } from "@/lib/format"
import { getContext } from "@/server/context/context"
import { getStaffMember } from "@/server/modules/staff/staff"

export const metadata: Metadata = { title: "Staff" }

async function StaffProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const s = await getStaffMember(await getContext(), id)
  if (!s) notFound()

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
          <EmptyState
            icon={CalendarCheck}
            title="No attendance yet"
            description="Staff attendance appears here once HR moves to the database."
          />
        </TabsContent>
        <TabsContent value="leave">
          <EmptyState
            icon={CalendarOff}
            title="No leave yet"
            description="Leave requests and balances appear here once HR moves to the database."
          />
        </TabsContent>
        <TabsContent value="payslips">
          <EmptyState
            icon={ReceiptText}
            title="No payslips yet"
            description="Payslips and the tax certificate appear here once payroll is run."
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
