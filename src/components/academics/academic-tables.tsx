"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { cn } from "@/lib/utils"
import type { BatchListRow } from "@/server/modules/academics/batches"
import type { CourseListRow } from "@/server/modules/academics/courses"

const linkCls = "font-medium hover:text-ocean-500 dark:hover:text-wave-400"

export type CourseRow = CourseListRow

const courseColumns: ColumnDef<CourseRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Course" />,
    meta: { label: "Course" },
    cell: ({ row }) => (
      <Link
        href={`/admin/courses/${row.original.id}`}
        className="block leading-tight"
      >
        <span className={linkCls}>{row.original.name}</span>
        <span className="block font-mono text-xs text-muted-foreground">
          {row.original.code}
        </span>
      </Link>
    ),
  },
  { accessorKey: "code", header: "Code" },
  { accessorKey: "programme", header: "Programme", filterFn: "equalsString" },
  { accessorKey: "pathway", header: "Pathway", filterFn: "equalsString" },
  {
    accessorKey: "units",
    header: "Units",
    cell: ({ getValue }) => (
      <span className="tabular-nums">{getValue<number>()}</span>
    ),
  },
  {
    accessorKey: "batches",
    header: "Batches",
    cell: ({ getValue }) => (
      <span className="tabular-nums">{getValue<number>()}</span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
  },
]

export function CoursesTable({
  data,
  programmes,
  pathways,
}: {
  data: CourseRow[]
  programmes: string[]
  pathways: string[]
}) {
  return (
    <DataTable
      columns={courseColumns}
      data={data}
      columnVisibility={{ code: false }}
      searchPlaceholder="Search course or code…"
      filters={[
        { columnId: "programme", title: "Programmes", options: programmes },
        { columnId: "pathway", title: "Pathways", options: pathways },
      ]}
      exportFileName="courses"
    />
  )
}

export type BatchRow = BatchListRow

const batchColumns: ColumnDef<BatchRow>[] = [
  {
    accessorKey: "code",
    header: ({ column }) => <SortableHeader column={column} title="Batch" />,
    meta: { label: "Batch" },
    cell: ({ row }) => (
      <Link
        href={`/admin/batches/${row.original.id}`}
        className="block leading-tight"
      >
        <span className={linkCls}>{row.original.code}</span>
        <span className="block text-xs text-muted-foreground">
          {row.original.course}
        </span>
      </Link>
    ),
  },
  { accessorKey: "course", header: "Course" },
  { accessorKey: "intake", header: "Intake", filterFn: "equalsString" },
  { accessorKey: "mode", header: "Mode", filterFn: "equalsString" },
  {
    accessorKey: "trainers",
    header: "Trainers",
    cell: ({ getValue }) =>
      getValue<string>() || <span className="text-warning">Not assigned</span>,
  },
  {
    accessorKey: "students",
    header: "Seats",
    cell: ({ row }) => {
      const pct = Math.round(
        (row.original.students / row.original.capacity) * 100,
      )
      return (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                pct >= 90 ? "bg-warning" : "bg-ocean-500",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs tabular-nums">
            {row.original.students}/{row.original.capacity}
          </span>
        </div>
      )
    },
  },
  { accessorKey: "capacity", header: "Capacity" },
  {
    accessorKey: "room",
    header: "Room",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  { accessorKey: "start", header: "Starts" },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={
          getValue<string>() === "Running"
            ? "success"
            : getValue<string>() === "Upcoming"
              ? "info"
              : "neutral"
        }
      />
    ),
  },
]

/** Opens the batch page, where Edit and Delete are. */
const batchEditColumn: ColumnDef<BatchRow> = {
  id: "actions",
  header: () => <span className="sr-only">Actions</span>,
  enableHiding: false,
  cell: ({ row }) => (
    <Button
      variant="ghost"
      size="sm"
      nativeButton={false}
      render={<Link href={`/admin/batches/${row.original.id}`} />}
      aria-label={`Edit or delete ${row.original.code}`}
    >
      <Pencil /> Edit
    </Button>
  ),
}

export function BatchesTable({
  data,
  intakes,
  canEdit = false,
}: {
  data: BatchRow[]
  intakes: string[]
  /** Shows an Edit button that opens the batch page (Edit and Delete). */
  canEdit?: boolean
}) {
  return (
    <DataTable
      columns={canEdit ? [...batchColumns, batchEditColumn] : batchColumns}
      data={data}
      columnVisibility={{ course: false, capacity: false }}
      searchPlaceholder="Search batch, course, trainer…"
      filters={[
        { columnId: "intake", title: "Intakes", options: intakes },
        {
          columnId: "mode",
          title: "Modes",
          options: ["Full-time", "Part-time", "Blended"],
        },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Upcoming", "Running", "Completed"],
        },
      ]}
      exportFileName="batches"
    />
  )
}
