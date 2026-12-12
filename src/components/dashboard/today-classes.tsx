import { Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/shared/status-badge"

export type TodayClass = {
  id: string
  time: string
  batch: string
  topic: string
  trainer: string
  room: string
  status: "Scheduled" | "Live" | "Completed" | "Cancelled"
}

/** Timeline list of today's class sessions; trainers get a join button. */
export function TodayClasses({
  classes,
  showJoin,
}: {
  classes: TodayClass[]
  showJoin?: boolean
}) {
  return (
    <ul className="divide-y">
      {classes.map((c) => (
        <li
          key={c.id}
          className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
        >
          <div className="w-12 shrink-0 text-sm font-semibold text-navy-700 tabular-nums dark:text-wave-400">
            {c.time}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{c.topic}</p>
            <p className="truncate text-xs text-muted-foreground">
              {c.batch} · {c.trainer} · {c.room}
            </p>
          </div>
          {showJoin && c.status !== "Completed" && c.status !== "Cancelled" ? (
            <Button
              size="sm"
              variant={c.status === "Live" ? "default" : "outline"}
            >
              <Video /> Join
            </Button>
          ) : (
            <StatusBadge status={c.status} />
          )}
        </li>
      ))}
    </ul>
  )
}
