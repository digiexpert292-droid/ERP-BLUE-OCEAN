"use client"

import { useState, useTransition } from "react"
import { Megaphone, Pin } from "lucide-react"
import type { Announcement } from "@/lib/comms-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import { markAnnouncementRead } from "@/server/modules/comms/actions"

/** The newest announcements sent to the viewer; opening one marks it read. */
export function LatestAnnouncements({ items }: { items: Announcement[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  if (!items.length)
    return (
      <p className="text-sm text-muted-foreground">No announcements yet.</p>
    )

  function toggle(id: string) {
    const next = open === id ? null : id
    setOpen(next)
    if (next) startTransition(() => void markAnnouncementRead({ id }))
  }

  return (
    <ul className="grid gap-3">
      {items.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => toggle(a.id)}
            aria-expanded={open === a.id}
            className="flex w-full gap-3 text-left"
          >
            {a.pinned ? (
              <Pin className="mt-0.5 size-4 shrink-0 text-ocean-500" />
            ) : (
              <Megaphone className="mt-0.5 size-4 shrink-0 text-ocean-500" />
            )}
            <span className="min-w-0">
              <span className="block text-sm font-medium">{a.title}</span>
              <span className="block text-xs text-muted-foreground">
                {formatDate(a.sendAt.slice(0, 10), {
                  day: "numeric",
                  month: "short",
                })}{" "}
                · {a.author}
              </span>
              <span
                className={cn(
                  "mt-1 block text-sm whitespace-pre-wrap text-muted-foreground",
                  open !== a.id && "line-clamp-1",
                )}
              >
                {a.body}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
