"use client"

import { useState } from "react"
import { PlayCircle, Search, Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/shared/empty-state"

export type RecordingRow = {
  id: string
  title: string
  batch: string
  dateLabel: string
  duration: string
  url: string
}

/** Class recordings, searchable; Watch opens the recording link. */
export function RecordingsList({ items }: { items: RecordingRow[] }) {
  const [q, setQ] = useState("")
  const shown = items.filter((r) =>
    r.title.toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <div className="grid gap-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search recordings"
          placeholder="Search recordings…"
          className="ps-8"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {shown.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => (
            <Card key={r.id} className="gap-0 overflow-hidden p-0">
              <div className="grid aspect-video place-items-center bg-gradient-to-br from-navy-900 to-navy-700">
                <PlayCircle className="size-12 text-wave-400" />
              </div>
              <div className="grid gap-1 p-4">
                <p className="font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">
                  {r.batch} · {r.dateLabel} · {r.duration}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 w-fit"
                  nativeButton={false}
                  render={
                    <a href={r.url} target="_blank" rel="noopener noreferrer" />
                  }
                >
                  <PlayCircle /> Watch
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={Video} title="No recordings found" />
      )}
    </div>
  )
}
