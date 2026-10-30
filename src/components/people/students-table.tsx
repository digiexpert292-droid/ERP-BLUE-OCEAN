"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney, type Currency } from "@/lib/format"
import { cn } from "@/lib/utils"

export type StudentRow = {
  id: string
  name: string
  programme: string
  batch: string
  intake: string
  attendance: number
  feeStatus: string
  balance: number
  currency: Currency
  status: string
}

const columns: ColumnDef<StudentRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Student" />,
    meta: { label: "Student" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.name}
        sub={row.original.id}
        href={`/admin/students/${row.original.id}`}
      />
    ),
  },
  { accessorKey: "id", header: "ID" },
  { accessorKey: "programme", header: "Programme", filterFn: "equalsString" },
  {
    accessorKey: "batch",
    header: "Batch",
    cell: ({ row }) => (
      <div className="leading-tight">
        <p>{row.original.batch}</p>
        <p className="text-xs text-muted-foreground">{row.original.intake}</p>
      </div>
    ),
  },
  { accessorKey: "intake", header: "Intake", filterFn: "equalsString" },
  {
    accessorKey: "attendance",
    header: ({ column }) => (
      <SortableHeader column={column} title="Attendance" />
    ),
    meta: { label: "Attendance" },
    cell: ({ getValue }) => {
      const v = getValue<number>()
      if (v === 0) return <span className="text-muted-foreground">—</span>
      return (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                v < 75 ? "bg-destructive" : "bg-success",
              )}
              style={{ width: `${v}%` }}
            />
          </div>
          <span
            className={cn(
              "text-xs tabular-nums",
              v < 75 && "font-medium text-destructive",
            )}
          >
            {v}%
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "feeStatus",
    header: "Fees",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <div className="leading-tight">
        <StatusBadge status={row.original.feeStatus} />
        {row.original.balance > 0 && (
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {formatMoney(row.original.balance, row.original.currency)} due
          </p>
        )}
      </div>
    ),
  },
  { accessorKey: "balance", header: "Balance" },
  { accessorKey: "currency", header: "Currency" },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
  },
]

// ID, intake and balance stay searchable/exportable but are shown inside other cells.
const hidden = { id: false, intake: false, balance: false, currency: false }

export function StudentsTable({
  data,
  programmes,
}: {
  data: StudentRow[]
  programmes: string[]
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      columnVisibility={hidden}
      searchPlaceholder="Search name, ID, batch…"
      filters={[
        { columnId: "programme", title: "Programmes", options: programmes },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Enrolled", "Active", "On hold", "Completed", "Withdrawn"],
        },
        {
          columnId: "feeStatus",
          title: "Fee statuses",
          options: ["Paid", "Partial", "Overdue"],
        },
      ]}
      exportFileName="students"
    />
  )
}
