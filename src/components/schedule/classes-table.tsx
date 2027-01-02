"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { ZonedRange } from "@/components/schedule/zoned-time"
import { formatDate } from "@/lib/time"

export type ClassRow = {
  id: string
  date: string
  start: string
  end: string
  when: "Today" | "Upcoming" | "Past"
  batch: string
  topic: string
  trainer: string
  room: string
  status: string
  joinUrl: string | null
}

/** A class that is over, with students, and nobody marked. */
const NO_ATTENDANCE = "No attendance"

const columns: ColumnDef<ClassRow>[] = [
  {
    accessorKey: "date",
    header: ({ column }) => <SortableHeader column={column} title="When" />,
    meta: { label: "Date" },
    cell: ({ row }) => (
      <div className="leading-tight whitespace-nowrap">
        <p className="font-medium">
          {formatDate(row.original.date, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
        </p>
        <p className="text-xs text-muted-foreground">
          <ZonedRange
            date={row.original.date}
            start={row.original.start}
            end={row.original.end}
          />
        </p>
      </div>
    ),
  },
  { accessorKey: "when", header: "Period", filterFn: "equalsString" },
  {
    accessorKey: "topic",
    header: "Class",
    cell: ({ row }) => (
      <Link
        href={`/admin/classes/${row.original.id}`}
        className="block leading-tight"
      >
        <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
          {row.original.topic}
        </span>
        <span className="block text-xs text-muted-foreground">
          {row.original.batch}
        </span>
      </Link>
    ),
  },
  { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
  { accessorKey: "trainer", header: "Trainer" },
  {
    accessorKey: "room",
    header: "Room",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => {
      const status = getValue<string>()
      return (
        <StatusBadge
          status={status}
          tone={status === NO_ATTENDANCE ? "warning" : undefined}
        />
      )
    },
  },
  {
    id: "join",
    header: "",
    cell: ({ row }) =>
      row.original.joinUrl &&
      (row.original.status === "Live" ||
        row.original.status === "Scheduled") ? (
        <Button
          size="sm"
          variant={row.original.status === "Live" ? "default" : "outline"}
          nativeButton={false}
          render={
            <a href={row.original.joinUrl} target="_blank" rel="noreferrer" />
          }
        >
          <Video /> Join
        </Button>
      ) : null,
  },
]

export function ClassesTable({
  data,
  batches,
}: {
  data: ClassRow[]
  batches: string[]
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      columnVisibility={{ when: false, batch: false }}
      searchPlaceholder="Search topic, batch, trainer…"
      filters={[
        {
          columnId: "when",
          title: "Periods",
          options: ["Today", "Upcoming", "Past"],
        },
        { columnId: "batch", title: "Batches", options: batches },
        {
          columnId: "status",
          title: "Statuses",
          options: [
            "Scheduled",
            "Live",
            "Completed",
            NO_ATTENDANCE,
            "Cancelled",
          ],
        },
      ]}
      exportFileName="classes"
      pageSize={12}
    />
  )
}
