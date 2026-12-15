"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { formatMoney, formatNumber } from "@/lib/format"
import { usageTone, type HealthTone } from "@/lib/platform-rules"
import { cn } from "@/lib/utils"

export type InstituteRow = {
  slug: string
  name: string
  subdomain: string
  type: string
  plan: string
  status: string
  statusTone: StatusTone
  students: number
  studentLimit: number
  usage: number
  campuses: number
  staff: number
  /** Plan price for the current students (no billing yet). */
  bill: number
  createdOn: string
  lastActive: string
}

const barTone: Record<HealthTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
}

const columns: ColumnDef<InstituteRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <SortableHeader column={column} title="Institute" />
    ),
    meta: { label: "Institute" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.name}
        sub={`${row.original.subdomain}.campus.studyblueocean.com`}
        href={`/platform/institutes/${row.original.slug}`}
      />
    ),
  },
  { accessorKey: "type", header: "Type", filterFn: "equalsString" },
  { accessorKey: "plan", header: "Plan", filterFn: "equalsString" },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <StatusBadge
        status={row.original.status}
        tone={row.original.statusTone}
      />
    ),
  },
  {
    accessorKey: "students",
    header: ({ column }) => <SortableHeader column={column} title="Students" />,
    meta: { label: "Students" },
    cell: ({ row }) => {
      const { students, studentLimit, usage } = row.original
      return (
        <div className="min-w-28">
          <p className="text-sm tabular-nums">
            {formatNumber(students)}
            <span className="text-muted-foreground">
              {" "}
              / {formatNumber(studentLimit)}
            </span>
          </p>
          <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", barTone[usageTone(usage)])}
              style={{ width: `${usage}%` }}
            />
          </div>
        </div>
      )
    },
  },
  { accessorKey: "campuses", header: "Campuses" },
  { accessorKey: "staff", header: "Staff logins" },
  {
    accessorKey: "bill",
    header: ({ column }) => (
      <SortableHeader column={column} title="Plan price" />
    ),
    meta: { label: "Plan price" },
    cell: ({ getValue }) => {
      const v = getValue<number>()
      return v ? (
        <span className="tabular-nums">{formatMoney(v)}</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    },
  },
  {
    accessorKey: "lastActive",
    header: ({ column }) => (
      <SortableHeader column={column} title="Last active" />
    ),
    meta: { label: "Last active" },
    cell: ({ getValue }) => (
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {getValue<string>()}
      </span>
    ),
  },
]

export function InstitutesTable({ rows }: { rows: InstituteRow[] }) {
  const uniq = (key: "type" | "plan" | "status") =>
    [...new Set(rows.map((r) => r[key]))].sort()
  return (
    <DataTable
      columns={columns}
      data={rows}
      searchPlaceholder="Search institutes…"
      exportFileName="institutes"
      filters={[
        { columnId: "plan", title: "Plans", options: uniq("plan") },
        { columnId: "status", title: "Statuses", options: uniq("status") },
        { columnId: "type", title: "Types", options: uniq("type") },
      ]}
    />
  )
}
