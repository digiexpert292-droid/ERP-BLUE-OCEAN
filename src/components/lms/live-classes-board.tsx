"use client"

import { Copy, Info, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"

export type LiveSessionRow = {
  id: string
  batch: string
  topic: string
  when: string
  joinUrl: string
}
export type JoinRow = { studentId: string; name: string; minutes: number }

/** Below this share of the class, a join counts as partial attendance. */
const PARTIAL = 0.5

/** Online classes: upcoming sessions (each with its meeting link) and who joined the last one. */
export function LiveClassesBoard({
  sessions,
  lastSession,
}: {
  sessions: LiveSessionRow[]
  lastSession?: {
    title: string
    date: string
    minutesPlanned: number
    joined: JoinRow[]
  }
}) {
  return (
    <div className="grid gap-4">
      <Card>
        <CardContent>
          <SectionTitle
            title="Upcoming online classes"
            description="Students join from their timetable; attendance is taken from the join log."
          />
          {sessions.length ? (
            <ul className="divide-y">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
                >
                  <Video className="size-4 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{s.topic}</span>
                    <span className="block text-xs text-muted-foreground">
                      {s.batch} · {s.when}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(s.joinUrl).catch(() => {})
                      toast.success("Join link copied")
                    }}
                  >
                    <Copy /> Copy link
                  </Button>
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={
                      <a
                        href={s.joinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                  >
                    Start
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No online classes in the next two weeks.
            </p>
          )}
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            Students wait in the waiting room until the trainer starts the
            class. The link opens 10 minutes before the start.
          </p>
        </CardContent>
      </Card>

      {lastSession && (
        <Card>
          <CardContent>
            <SectionTitle
              title={`Join log · ${lastSession.title}`}
              description={`${lastSession.date} · ${lastSession.minutesPlanned} minutes planned`}
            />
            <ul className="divide-y text-sm">
              {lastSession.joined.map((j) => {
                const partial = j.minutes < lastSession.minutesPlanned * PARTIAL
                return (
                  <li
                    key={j.studentId}
                    className="flex items-center gap-3 py-2"
                  >
                    <span className="min-w-0 flex-1">{j.name}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {j.minutes} min
                    </span>
                    <StatusBadge
                      status={partial ? "Partial" : "Present"}
                      tone={partial ? "warning" : "success"}
                    />
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
