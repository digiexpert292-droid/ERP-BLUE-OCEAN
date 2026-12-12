import type { Metadata } from "next"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { PageHeader } from "@/components/shared/page-header"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import {
  defaultBadges as badges,
  leaderboard,
  pointValues,
} from "@/lib/engagement-rules"
import { getContext } from "@/server/context/context"
import { boards } from "@/server/modules/engagement/points"

export const metadata: Metadata = { title: "Gamification" }

const activity: Record<keyof typeof pointValues, string> = {
  lesson: "Finish a lesson",
  quiz: "Submit a quiz",
  assignment: "Hand in an assignment",
  post: "Post in a discussion",
  "answer-accepted": "Answer accepted by the trainer",
  "streak-day": "Each day of a learning streak",
}

async function Boards() {
  const list = await boards(await getContext())
  if (!list.length)
    return (
      <p className="text-sm text-muted-foreground lg:col-span-2">
        Leaderboards appear once batches are running.
      </p>
    )
  return list.map((b) => {
    const board = leaderboard(b.rows, new Set(b.optedOut), "")
    return (
      <Card key={b.id}>
        <CardContent>
          <SectionTitle
            title={`Leaderboard · ${b.code}`}
            description={`${b.rows.length - board.length} student(s) chose not to appear.`}
          />
          <ol className="divide-y text-sm">
            {board.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <span className="w-6 text-muted-foreground tabular-nums">
                  {r.rank}
                </span>
                <span className="min-w-0 flex-1">{r.name}</span>
                <span className="tabular-nums">{r.points} pts</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    )
  })
}

export default function GamificationPage() {
  return (
    <>
      <PageHeader
        title="Gamification"
        description="Points, badges and class leaderboards that keep students coming back."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent>
            <SectionTitle title="Points" />
            <ul className="divide-y text-sm">
              {Object.entries(pointValues).map(([kind, value]) => (
                <li key={kind} className="flex justify-between gap-3 py-2">
                  <span>{activity[kind as keyof typeof pointValues]}</span>
                  <span className="font-medium tabular-nums">{value} pts</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <SectionTitle title="Badges" />
            <ul className="divide-y text-sm">
              {badges.map((b) => (
                <li key={b.id} className="flex justify-between gap-3 py-2">
                  <span className="font-medium">{b.name}</span>
                  <span className="text-muted-foreground">{b.description}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Suspense fallback={<Skeleton className="h-40 lg:col-span-2" />}>
          <Boards />
        </Suspense>
      </div>
    </>
  )
}
