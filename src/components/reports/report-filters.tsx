"use client"

import { useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { portalPath } from "@/lib/tenancy"
import type { ReportFilter } from "@/lib/report-period"

const ALL = "__all__"

/** Batch and dates of a report; the address keeps them, so it can be shared. */
export function ReportFilters({
  value,
  batches,
}: {
  value: ReportFilter
  batches: { id: string; code: string }[]
}) {
  const router = useRouter()
  const path = portalPath(usePathname())
  const [pending, start] = useTransition()
  const any = !!(value.batchId || value.from || value.to)

  function go(next: ReportFilter) {
    const q = new URLSearchParams()
    if (next.batchId) q.set("batch", next.batchId)
    if (next.from) q.set("from", next.from)
    if (next.to) q.set("to", next.to)
    start(() => router.push(q.size ? `${path}?${q}` : path, { scroll: false }))
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" aria-busy={pending}>
      <Select
        value={value.batchId ?? ALL}
        items={[
          { value: ALL, label: "All batches" },
          ...batches.map((b) => ({ value: b.id, label: b.code })),
        ]}
        onValueChange={(v) =>
          v && go({ ...value, batchId: v === ALL ? undefined : v })
        }
      >
        <SelectTrigger className="w-full sm:w-52" aria-label="Batch">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All batches</SelectItem>
          {batches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        From
        <Input
          type="date"
          className="w-40"
          aria-label="From date"
          key={`from-${value.from}`}
          defaultValue={value.from ?? ""}
          onBlur={(e) =>
            e.target.value !== (value.from ?? "") &&
            go({ ...value, from: e.target.value || undefined })
          }
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        To
        <Input
          type="date"
          className="w-40"
          aria-label="To date"
          key={`to-${value.to}`}
          defaultValue={value.to ?? ""}
          onBlur={(e) =>
            e.target.value !== (value.to ?? "") &&
            go({ ...value, to: e.target.value || undefined })
          }
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </label>
      {any && (
        <Button variant="ghost" size="sm" onClick={() => go({})}>
          <X /> Clear
        </Button>
      )}
    </div>
  )
}

/** The month a report ends with. */
export function MonthFilter({
  value,
  months,
}: {
  value: string
  months: { value: string; label: string }[]
}) {
  const router = useRouter()
  const path = portalPath(usePathname())
  return (
    <Select
      value={value}
      items={months}
      onValueChange={(v) =>
        v && router.push(`${path}?month=${v}`, { scroll: false })
      }
    >
      <SelectTrigger className="w-48" aria-label="Month">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {months.map((m) => (
          <SelectItem key={m.value} value={m.value}>
            {m.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
