"use client"

import Link from "next/link"
import { Copy, Info, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SectionTitle } from "@/components/shared/info-list"
import { StatusBadge } from "@/components/shared/status-badge"
import { JoinLinkButton } from "@/components/schedule/join-link-button"
import type { OnlineClass } from "@/server/modules/schedule/sessions"

/**
 * Upcoming classes with their meeting links. Staff copy, start and (with
 * `canEditLinks`) add or change a link; students join.
 */
export function LiveClassesBoard({
  sessions,
  student,
  canEditLinks,
  hrefBase,
}: {
  sessions: OnlineClass[]
  student?: boolean
  canEditLinks?: boolean
  /** Base path of the class page, e.g. "/trainer/classes". */
  hrefBase?: string
}) {
  return (
    <Card>
      <CardContent>
        <SectionTitle
          title={canEditLinks ? "Upcoming classes" : "Upcoming online classes"}
          description={
            student
              ? "Click Join class to open the meeting."
              : "Students join with the class link. Mark attendance on the class page once the class starts."
          }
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
                  <span className="flex items-center gap-2 font-medium">
                    {hrefBase ? (
                      <Link
                        href={`${hrefBase}/${s.id}`}
                        className="hover:text-ocean-500 dark:hover:text-wave-400"
                      >
                        {s.topic}
                      </Link>
                    ) : (
                      s.topic
                    )}
                    {s.live && <StatusBadge status="Live" />}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {s.batch} · {s.when}
                    {!s.joinUrl && " · No link yet"}
                  </span>
                </span>
                {canEditLinks && (
                  <JoinLinkButton
                    sessionId={s.id}
                    joinUrl={s.joinUrl}
                    size="sm"
                  />
                )}
                {s.joinUrl && !student && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard?.writeText(s.joinUrl!).catch(() => {})
                      toast.success("Join link copied")
                    }}
                  >
                    <Copy /> Copy link
                  </Button>
                )}
                {s.joinUrl && (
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
                    {student ? "Join class" : "Start"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {canEditLinks
              ? "No classes in the next two weeks."
              : "No online classes in the next two weeks."}
          </p>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          {student
            ? "The class opens in a new tab. If a link is missing, ask your trainer."
            : "Create the meeting in Google Meet, Zoom or Teams and paste its link here. An online room's own link is used when a class has none."}
        </p>
      </CardContent>
    </Card>
  )
}
