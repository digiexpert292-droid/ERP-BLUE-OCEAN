import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  Briefcase,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Users,
  Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatCard } from "@/components/shared/stat-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { TrainerPermissionsPanel } from "@/components/people/trainer-permissions-panel"
import { courseById, intakeById } from "@/lib/mock/academics"
import {
  batchesForTrainer,
  studentsInBatch,
  trainerById,
  trainers,
} from "@/lib/mock/people"
import { slots, weekdays } from "@/lib/mock/schedule"
import { users } from "@/lib/mock/users"
import { employeeById, payslipsFor } from "@/lib/mock/hr"
import { PayslipsList } from "@/components/hr/payslips-list"
import { HoursTaughtTab, LeaveTab } from "@/components/hr/profile-tabs"
import { formatMoney } from "@/lib/format"

export function generateStaticParams() {
  return trainers.map((t) => ({ id: t.id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/[tenant]/admin/trainers/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: trainerById(id)?.name ?? "Trainer" }
}

async function TrainerProfilePageContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const t = trainerById(id)
  if (!t) notFound()

  const own = batchesForTrainer(t.id)
  const mySlots = slots.filter((s) => own.some((b) => b.id === s.batchId))
  const switches = users.find((u) => u.id === t.userId)?.switches ?? {}
  const students = own.reduce((n, b) => n + studentsInBatch(b.id).length, 0)
  return (
    <>
      <ProfileHeader
        backHref="/admin/trainers"
        backLabel="Trainers"
        avatar
        title={t.name}
        subtitle={`${t.qualification} · ${t.subjects.join(", ")}`}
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
          { icon: MapPin, label: t.city },
          { icon: Briefcase, label: `Since ${t.joined}` },
        ]}
        actions={
          <>
            {t.status === "Invited" && (
              <Button variant="outline">Resend invite</Button>
            )}
            <Button>Edit trainer</Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Batches"
          value={String(own.length)}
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
          value={`${t.hoursThisMonth} h`}
          icon={Clock}
          tone="success"
        />
        <StatCard
          label={t.monthlySalary ? "Monthly salary" : "Rate per hour"}
          value={formatMoney(t.monthlySalary ?? t.ratePerHour)}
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
                  { label: "Subjects", value: t.subjects.join(", ") },
                  { label: "Contract", value: t.type },
                  { label: "Rate per hour", value: formatMoney(t.ratePerHour) },
                  {
                    label: "Monthly salary",
                    value: t.monthlySalary
                      ? formatMoney(t.monthlySalary)
                      : "Paid per hour",
                  },
                  { label: "City", value: t.city },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions">
          <TrainerPermissionsPanel name={t.name} initial={switches} />
        </TabsContent>

        <TabsContent value="batches">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {own.length ? (
              own.map((b) => (
                <Link
                  key={b.id}
                  href={`/admin/batches/${b.id}`}
                  className="group"
                >
                  <Card className="h-full gap-2 p-5 transition-shadow group-hover:shadow-md">
                    <p className="font-semibold group-hover:text-ocean-500">
                      {b.code}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {courseById(b.courseId).name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {intakeById(b.intakeId).name} · {b.mode} ·{" "}
                      {studentsInBatch(b.id).length} students
                    </p>
                    {b.trainerIds.length > 1 && (
                      <StatusBadge
                        status="Co-trained"
                        tone="info"
                        className="mt-1 w-fit"
                      />
                    )}
                  </Card>
                </Link>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No batches assigned yet.
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="timetable">
          <Card>
            <CardContent>
              <SectionTitle
                title="Weekly timetable"
                description="Times in Pakistan time (PKT)."
              />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {weekdays.map((d) => {
                  const day = mySlots.filter((s) => s.day === d)
                  return (
                    <div key={d} className="rounded-lg border bg-muted/30 p-3">
                      <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        {d}
                      </p>
                      {day.length ? (
                        day.map((s) => (
                          <div
                            key={s.batchId + s.start}
                            className="mb-2 rounded-md bg-card p-2 text-xs shadow-sm ring-1 ring-border last:mb-0"
                          >
                            <p className="font-semibold text-navy-700 dark:text-wave-400">
                              {s.start}–{s.end}
                            </p>
                            <p className="truncate">
                              {own.find((b) => b.id === s.batchId)?.code}
                            </p>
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
          <HoursTaughtTab trainerId={t.id} />
        </TabsContent>

        <TabsContent value="leave">
          <LeaveTab employeeId={t.id} />
        </TabsContent>

        <TabsContent value="payslips">
          <PayslipsList
            employee={employeeById(t.id)!}
            slips={payslipsFor(t.id)}
          />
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
