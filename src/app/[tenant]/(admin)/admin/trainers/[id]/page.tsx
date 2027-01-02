import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import {
  Briefcase,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  UserRoundX,
  Users,
  Wallet,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { TrainerPermissionsPanel } from "@/components/people/trainer-permissions-panel"
import {
  EditTrainerButton,
  TrainerBatches,
} from "@/components/people/trainer-profile-actions"
import { InviteLinkButton } from "@/components/access/invite-link-button"
import { PayslipsList } from "@/components/hr/payslips-list"
import { HoursTaughtTab, LeaveTab } from "@/components/hr/profile-tabs"
import { formatMoney } from "@/lib/format"
import { campusToday, formatDate } from "@/lib/time"
import { canAdminDelete } from "@/server/actions/admin-delete"
import { getContext } from "@/server/context/context"
import { DeleteButton } from "@/components/shared/delete-button"
import { deleteTrainer } from "@/server/modules/trainers/actions"
import { canDo, canManageAccess } from "@/server/guards/guards"
import { personHr } from "@/server/modules/hr/person"
import {
  assignableBatches,
  getTrainer,
} from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "Trainer" }

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

async function TrainerProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getContext()
  const t = await getTrainer(ctx, id)
  if (!t) notFound()
  const canDelete = await canAdminDelete(ctx, "staff")
  const [hr, canInvite, canAssign] = await Promise.all([
    personHr(ctx, t.userId),
    canManageAccess(ctx),
    canDo(ctx, "staff", "full"),
  ])
  const taught = new Set(t.batches.map((b) => b.id))
  const assignable = canAssign
    ? (await assignableBatches(ctx)).filter((b) => !taught.has(b.id))
    : []
  const notOnHr = (
    <EmptyState
      icon={UserRoundX}
      title="Not on HR"
      description="Trainers need a login to be on attendance, leave and payroll."
    />
  )

  // What payroll uses: the contract in force, else the trainer record.
  const salary = hr
    ? hr.employee.payBasis === "Monthly"
      ? (hr.employee.salary ?? null)
      : null
    : t.monthlySalary
  const rate = hr ? (hr.employee.rate ?? 0) : t.ratePerHour
  const thisMonth = campusToday().slice(0, 7)
  const students = t.batches.reduce((n, b) => n + b.students, 0)
  return (
    <>
      <ProfileHeader
        backHref="/admin/trainers"
        backLabel="Trainers"
        avatar
        title={t.name}
        subtitle={`${t.qualification} · ${t.subjects}`}
        badges={
          <>
            <StatusBadge
              status={t.status}
              tone={t.status === "Invited" ? "info" : undefined}
            />
            <StatusBadge status={t.type} tone="neutral" />
          </>
        }
        meta={[
          { icon: Mail, label: t.email },
          { icon: Phone, label: t.phone },
          ...(t.city ? [{ icon: MapPin, label: t.city }] : []),
          { icon: Briefcase, label: `Since ${t.joined}` },
        ]}
        actions={
          <>
            {t.status === "Invited" && canInvite && t.userId && (
              <InviteLinkButton userId={t.userId} />
            )}
            {canDelete && (
              <DeleteButton
                what="trainer"
                name={t.name}
                remove={deleteTrainer.bind(null, { id: t.id })}
                after="/admin/trainers"
              />
            )}
            <EditTrainerButton
              trainer={{
                id: t.id,
                name: t.name,
                email: t.email,
                phone: t.phone,
                type: t.type,
                qualification: t.qualification,
                subjects: t.subjects,
                ratePerHour: String(t.ratePerHour),
                monthlySalary: t.monthlySalary ? String(t.monthlySalary) : "",
                city: t.city,
                joined: t.joinedOn,
                status: t.employment,
                leftOn: t.leftOn,
              }}
              hasContract={hr?.employee.hasContract ?? false}
            />
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Batches"
          value={String(t.batches.length)}
          icon={GraduationCap}
        />
        <StatCard
          label="Students"
          value={String(students)}
          icon={Users}
          tone="ocean"
        />
        <StatCard
          label="Hours this month"
          value={
            hr
              ? `${hr.hours.find((h) => h.month === thisMonth)?.hours ?? 0} h`
              : "—"
          }
          icon={Clock}
          tone="success"
          hint={hr ? "Classes with attendance taken" : "Needs a login first"}
        />
        <StatCard
          label={salary ? "Monthly salary" : "Rate per hour"}
          value={formatMoney(salary ?? rate)}
          icon={Wallet}
          tone="navy"
        />
      </div>

      <Tabs defaultValue="profile">
        <div className="mb-4 overflow-x-auto overflow-y-hidden p-0.5">
          <TabsList>
            {[
              ["profile", "Profile"],
              ["permissions", "Permissions"],
              ["batches", "Batches"],
              ["timetable", "Timetable"],
              ["hours", "Hours taught"],
              ["leave", "Leave"],
              ["payslips", "Payslips"],
            ].map(([v, l]) => (
              <TabsTrigger key={v} value={v!} className="px-3">
                {l}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="profile">
          <Card>
            <CardContent>
              <SectionTitle title="Profile" />
              <InfoList
                columns={3}
                items={[
                  { label: "Full name", value: t.name },
                  { label: "Email", value: t.email },
                  { label: "Phone", value: t.phone },
                  { label: "Qualification", value: t.qualification },
                  { label: "Subjects", value: t.subjects },
                  { label: "Contract", value: t.type },
                  { label: "Rate per hour", value: formatMoney(rate) },
                  {
                    label: "Monthly salary",
                    value: salary ? formatMoney(salary) : "Paid per hour",
                  },
                  ...(t.leftOn
                    ? [
                        {
                          label: "Last working day",
                          value: formatDate(t.leftOn),
                        },
                      ]
                    : []),
                  { label: "City", value: t.city || "—" },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions">
          <TrainerPermissionsPanel
            trainerId={t.id}
            name={t.name}
            initial={t.switches}
            canEdit={canInvite}
          />
        </TabsContent>

        <TabsContent value="batches">
          <TrainerBatches
            trainerId={t.id}
            batches={t.batches}
            assignable={assignable}
            canEdit={canAssign}
          />
        </TabsContent>

        <TabsContent value="timetable">
          <Card>
            <CardContent>
              <SectionTitle title="Weekly timetable" />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {weekdays.map((d) => {
                  const day = t.slots.filter((s) => s.day === d)
                  return (
                    <div key={d} className="rounded-lg border bg-muted/30 p-3">
                      <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {d}
                      </p>
                      {day.length ? (
                        day.map((s) => (
                          <div
                            key={s.id}
                            className="mb-2 rounded-md bg-card p-2 text-xs shadow-sm ring-1 ring-border last:mb-0"
                          >
                            <p className="font-semibold text-navy-700 dark:text-wave-400">
                              {s.start}–{s.end}
                            </p>
                            <p className="truncate">{s.batch}</p>
                            <p className="truncate text-muted-foreground">
                              {s.room}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground">Free</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hours">
          {hr ? (
            <HoursTaughtTab employee={hr.employee} months={hr.hours} />
          ) : (
            notOnHr
          )}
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
export default function TrainerProfilePage({
  params,
}: PageProps<"/[tenant]/admin/trainers/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TrainerProfilePageContent params={params} />
    </Suspense>
  )
}
