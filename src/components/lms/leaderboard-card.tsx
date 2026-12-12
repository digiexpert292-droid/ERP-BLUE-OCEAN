"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { SectionTitle } from "@/components/shared/info-list"
import { leaderboard } from "@/lib/engagement-rules"
import { cn } from "@/lib/utils"
import { setLeaderboardOptOut } from "@/server/modules/engagement/actions"

/** Class leaderboard with the viewer's own "show me" switch (opt-out). */
export function LeaderboardCard({
  rows,
  optedOut,
  viewerId,
}: {
  rows: { id: string; name: string; points: number }[]
  optedOut: string[]
  viewerId: string
}) {
  const [showMe, setShowMe] = useState(!optedOut.includes(viewerId))
  const [pending, start] = useTransition()
  const toggle = (show: boolean) => {
    setShowMe(show)
    start(async () => {
      const r = await setLeaderboardOptOut({ hidden: !show })
      if (!r.ok) {
        setShowMe(!show)
        toast.error(r.error)
      }
    })
  }
  const hidden = new Set(optedOut.filter((id) => id !== viewerId))
  if (!showMe) hidden.add(viewerId)
  const board = leaderboard(rows, hidden, viewerId)

  return (
    <Card>
      <CardContent className="grid gap-3">
        <SectionTitle
          title="Leaderboard"
          description="Your class, this term."
        />
        <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
          <span>
            <span className="block font-medium">
              Show me on the leaderboard
            </span>
            <span className="block text-xs text-muted-foreground">
              {showMe
                ? "Classmates can see your name and points."
                : "Only you can see your place."}
            </span>
          </span>
          <Switch
            checked={showMe}
            disabled={pending}
            onCheckedChange={toggle}
          />
        </label>
        <ol className="divide-y">
          {board.map((r) => (
            <li
              key={r.id}
              className={cn(
                "flex items-center gap-3 py-2 text-sm",
                r.isYou && "font-semibold",
              )}
            >
              <span className="w-6 text-muted-foreground tabular-nums">
                {r.rank}
              </span>
              <span className="min-w-0 flex-1">{r.isYou ? "You" : r.name}</span>
              <span className="tabular-nums">{r.points} pts</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
