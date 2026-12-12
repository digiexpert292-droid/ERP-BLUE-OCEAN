import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { CalendarClock, GraduationCap, MapPin, Users } from "lucide-react"
import { Card } from "@/components/ui/card"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/shared/status-badge"
import { addDays, campusToday, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { getContext } from "@/server/context/context"
import {
  LOW_ATTENDANCE_LIMIT,
  batchRates,
} from "@/server/modules/schedule/attendance-stats"
import { listSessions } from "@/server/modules/schedule/sessions"
import { getOwnTrainer } from "@/server/modules/trainers/trainers"

export const metadata: Metadata = { title: "My batches" }

async function Batches() {
  const ctx = await getContext()
  const today = campusToday()
  const [me, rates, upcoming] = await Promise.all([
    getOwnTrainer(ctx),
    batchRates(ctx),
    listSessions(ctx, { from: today, to: addDays(today, 60) }),
  ])
  if (!me?.batches.length)
    return (
      <EmptyState
        icon={GraduationCap}
        title="No batches yet"
        description="Batches you are assigned to appear here."
      />
    )

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {me.batches.map((b) => {
        const rate = rates.get(b.id)?.rate ?? null
        const next = upcoming.find(
          (s) =>
            s.batchId === b.id &&
            (s.status === "Scheduled" || s.status === "Live"),
        )
        return (
          <Card key={b.id} className="gap-0 p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-mono text-sm font-semibold">{b.code}</p>
              <StatusBadge
                status={b.isMain ? "Main trainer" : "Co-trainer"}
                tone={b.isMain ? "info" : "neutral"}
              />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{b.course}</p>
            <ul className="mt-4 grid gap-1.5 text-sm">
              <li className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" />
                {b.students} students
                {rate !== null && (
                  <span
                    className={cn(
                      "ms-auto tabular-nums",
                      rate < LOW_ATTENDANCE_LIMIT
                        ? "text-destructive"
                        : "text-success",
                    )}
                  >
                    {rate}% attendance
                  </span>
                )}
              </li>
              <li className="flex items-center gap-2">
                <CalendarClock className="size-4 text-muted-foreground" />
                {next
                  ? `Next class ${formatDate(next.date, { weekday: "short", day: "numeric", month: "short" })} · ${next.start}`
                  : "No upcoming class"}
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="size-4 text-muted-foreground" />
                {b.room}
              </li>
            </ul>
            {next && (
              <Link
                href={`/trainer/classes/${next.id}`}
                className="mt-4 text-sm font-medium text-ocean-500 hover:underline dark:text-wave-400"
              >
                Open next class
              </Link>
            )}
          </Card>
        )
      })}
    </div>
  )
}

export default function TrainerBatchesPage() {
  return (
    <>
      <PageHeader
        title="My batches"
        description="Batches you teach, with their next class and attendance."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Batches />
      </Suspense>
    </>
  )
}
