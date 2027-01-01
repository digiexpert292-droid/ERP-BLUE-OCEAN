import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { BookOpen, Mail, Phone } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { InfoList, SectionTitle } from "@/components/shared/info-list"
import { ProfileHeader } from "@/components/shared/profile-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { getContext } from "@/server/context/context"
import { myHoursTaught } from "@/server/modules/hr/attendance"
import { getOwnTrainer } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "My profile" }

async function Profile() {
  const ctx = await getContext()
  const [t, hours] = await Promise.all([
    getOwnTrainer(ctx),
    myHoursTaught(ctx, [campusToday().slice(0, 7)]),
  ])
  if (!t)
    return (
      <EmptyState
        icon={BookOpen}
        title="No trainer record yet"
        description="Ask the institute admin to link your login to your trainer record."
      />
    )

  return (
    <>
      <ProfileHeader
        backHref="/trainer"
        backLabel="Today"
        avatar
        title={t.name}
        subtitle={`${t.type} trainer · ${t.qualification}`}
        badges={<StatusBadge status={t.status} />}
        meta={[
          { icon: Mail, label: t.email },
          { icon: Phone, label: t.phone },
          { icon: BookOpen, label: t.subjects },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <SectionTitle title="Work" />
            <InfoList
              items={[
                {
                  label: "Pay",
                  value: t.monthlySalary
                    ? `${formatMoney(t.monthlySalary)} / month`
                    : `${formatMoney(t.ratePerHour)} / hour`,
                },
                {
                  label: "Hours this month",
                  value: `${hours[0]?.hours ?? 0} h`,
                },
                { label: "Joined", value: t.joined },
                { label: "City", value: t.city || "—" },
              ]}
            />
            <Link
              href="/trainer/leave-pay"
              className="mt-4 inline-block text-sm font-medium text-ocean-500 hover:underline dark:text-wave-400"
            >
              Leave & payslips
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <SectionTitle title="My batches" />
            {t.batches.length ? (
              <ul className="grid gap-2 text-sm">
                {t.batches.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>
                      <span className="font-medium">{b.code}</span>
                      <span className="block text-xs text-muted-foreground">
                        {b.course} · {b.students} students
                      </span>
                    </span>
                    <StatusBadge
                      status={b.isMain ? "Main trainer" : "Co-trainer"}
                      tone={b.isMain ? "info" : "neutral"}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No batches assigned yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

export default function TrainerProfilePage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Profile />
    </Suspense>
  )
}
