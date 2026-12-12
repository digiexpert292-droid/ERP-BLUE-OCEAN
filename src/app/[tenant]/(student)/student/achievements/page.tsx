import type { Metadata } from "next"
import { Award, Flame, Lock, Star } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard } from "@/components/shared/stat-card"
import { LeaderboardCard } from "@/components/lms/leaderboard-card"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { EmptyState } from "@/components/shared/empty-state"
import { defaultBadges as badges } from "@/lib/engagement-rules"
import { getContext } from "@/server/context/context"
import { myAchievements } from "@/server/modules/engagement/points"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Achievements" }

async function Content() {
  const mine = await myAchievements(await getContext())
  if (!mine)
    return (
      <EmptyState
        icon={Award}
        title="No achievements yet"
        description="Points appear once you start learning."
      />
    )
  const me = mine.engagement
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Points" value={String(me.points)} icon={Star} />
        <StatCard
          label="Learning streak"
          value={`${me.streak.days} day${me.streak.days === 1 ? "" : "s"}`}
          icon={Flame}
          tone={me.streak.alive ? "warning" : "navy"}
          hint={
            me.streak.alive ? "Keep it going today" : "Start a new streak today"
          }
        />
        <StatCard
          label="Badges"
          value={`${me.earned.length} of ${badges.length}`}
          icon={Award}
          tone="success"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardContent>
            <SectionTitle title="Badges" />
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {badges.map((b) => {
                const earned = me.earned.includes(b.id)
                return (
                  <li
                    key={b.id}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3",
                      !earned && "opacity-60",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-full",
                        earned
                          ? "bg-warning/15 text-warning"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {earned ? (
                        <Award className="size-5" />
                      ) : (
                        <Lock className="size-4" />
                      )}
                    </span>
                    <span>
                      <span className="block text-sm font-medium">
                        {b.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {b.description}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
        <LeaderboardCard
          rows={mine.rows}
          optedOut={mine.optedOut}
          viewerId={mine.studentId}
        />
      </div>
    </>
  )
}

export default function AchievementsPage() {
  return (
    <>
      <PageHeader
        title="Achievements"
        description="Points for lessons, quizzes, assignments and helping others."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Content />
      </Suspense>
    </>
  )
}
