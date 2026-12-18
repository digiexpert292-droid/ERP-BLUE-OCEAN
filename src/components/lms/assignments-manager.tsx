"use client"

import { useState } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { AssignmentDialog } from "@/components/lms/assignment-dialog"
import { addDays, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import type {
  AssignmentRow,
  BatchUnits,
} from "@/server/modules/lms/assignments"

function columns(hrefBase: string, today: string): ColumnDef<AssignmentRow>[] {
  return [
    {
      accessorKey: "title",
      header: ({ column }) => (
        <SortableHeader column={column} title="Assignment" />
      ),
      meta: { label: "Assignment" },
      cell: ({ row }) => (
        <Link
          href={`${hrefBase}/${row.original.id}`}
          className="block leading-tight"
        >
          <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
            {row.original.title}
          </span>
          <span className="block text-xs text-muted-foreground">
            {row.original.unit}
          </span>
        </Link>
      ),
    },
    { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
    {
      accessorKey: "due",
      header: ({ column }) => <SortableHeader column={column} title="Due" />,
      meta: { label: "Due" },
      cell: ({ getValue }) => {
        const d = getValue<string>()
        const soon = d >= today && d <= addDays(today, 3)
        return (
          <span
            className={cn(
              "whitespace-nowrap",
              soon && "font-medium text-warning",
            )}
          >
            {formatDate(d)}
          </span>
        )
      },
    },
    {
      accessorKey: "submitted",
      header: "Submissions",
      cell: ({ row }) => {
        const { submitted, marked, students } = row.original
        return (
          <div className="text-xs leading-tight tabular-nums">
            <p>
              <span className="font-medium">{submitted}</span>/{students}{" "}
              submitted
            </p>
            <p className="text-muted-foreground">{marked} marked</p>
          </div>
        )
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={getValue<string>() === "Closed" ? "neutral" : undefined}
        />
      ),
    },
  ]
}

export function AssignmentsManager({
  rows,
  batches,
  hrefBase,
  today,
  canCreate = true,
  rubrics = [],
}: {
  rows: AssignmentRow[]
  batches: BatchUnits[]
  hrefBase: string
  today: string
  /** Admins, and trainers with "Create assignments" on. */
  canCreate?: boolean
  /** Marking rubrics that can be attached. */
  rubrics?: { id: string; title: string }[]
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {canCreate && (
        <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
          {!batches.length && (
            <p className="text-sm text-muted-foreground">
              No open batch is assigned to you yet, so there is nothing to set
              work for. The office adds trainers to batches.
            </p>
          )}
          <Button disabled={!batches.length} onClick={() => setOpen(true)}>
            <Plus /> New assignment
          </Button>
        </div>
      )}
      {!canCreate && hrefBase.startsWith("/trainer") && (
        <p className="mb-4 text-sm text-muted-foreground">
          Creating assignments is switched off for your login. The office can
          turn on &ldquo;Create assignments&rdquo; in your trainer permissions.
        </p>
      )}
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <DataTable
            columns={columns(hrefBase, today)}
            data={rows}
            searchPlaceholder="Search assignment or unit…"
            filters={[
              {
                columnId: "batch",
                title: "Batches",
                options: [...new Set(rows.map((r) => r.batch))],
              },
              {
                columnId: "status",
                title: "Statuses",
                options: ["Draft", "Published", "Closed"],
              },
            ]}
            exportFileName="assignments"
          />
        </CardContent>
      </Card>

      <AssignmentDialog
        open={open}
        onOpenChange={setOpen}
        batches={batches}
        rubrics={rubrics}
        today={today}
      />
    </>
  )
}
