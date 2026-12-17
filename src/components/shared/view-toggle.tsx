"use client"

import { LayoutGrid, List } from "lucide-react"
import { Button } from "@/components/ui/button"

export type RecordView = "list" | "grid"

/** The list / grid switch shown above records. */
export function ViewToggle({
  view,
  onChange,
}: {
  view: RecordView
  onChange: (view: RecordView) => void
}) {
  return (
    <div className="flex shrink-0 rounded-lg border bg-card p-0.5">
      <Button
        variant={view === "list" ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label="List view"
        aria-pressed={view === "list"}
        onClick={() => onChange("list")}
      >
        <List />
      </Button>
      <Button
        variant={view === "grid" ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label="Grid view"
        aria-pressed={view === "grid"}
        onClick={() => onChange("grid")}
      >
        <LayoutGrid />
      </Button>
    </div>
  )
}
