"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { StudentListRow as StudentRow } from "@/server/modules/students/students"

const columns: ColumnDef<StudentRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Student" />,
    meta: { label: "Student" },
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <Avatar className="size-8">
          <AvatarFallback className="bg-wave-100 text-xs font-semibold text-navy-700 dark:bg-wave-400/15 dark:text-wave-400">
            {initials(row.original.name)}
          </AvatarFallback>
        </Avatar>
        <div className="leading-tight">
          <p className="font-medium">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.studentNo}
          </p>
        </div>
      </div>
    ),
  },
  { accessorKey: "programme", header: "Programme", filterFn: "equalsString" },
  {
    accessorKey: "batch",
    header: "Batch",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "attendance",
    header: ({ column }) => (
      <SortableHeader column={column} title="Attendance" />
    ),
    meta: { label: "Attendance" },
    cell: ({ getValue }) => {
      const v = getValue<number | null>()
      if (v === null) return <span className="text-muted-foreground">—</span>
      return (
        <span
          className={cn(
            "font-medium tabular-nums",
            v < 75 && "text-destructive",
          )}
        >
          {v}%
        </span>
      )
    },
  },
  {
    accessorKey: "feeStatus",
    header: "Fees",
    filterFn: "equalsString",
    cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
  },
]

export function RecentStudentsTable({ data }: { data: StudentRow[] }) {
  const programmes = [
    ...new Set(data.map((s) => s.programme).filter((p) => p !== "—")),
  ].sort()
  return (
    <DataTable
      columns={columns}
      data={data}
      searchPlaceholder="Search name, batch…"
      filters={[
        {
          columnId: "programme",
          title: "Programmes",
          options: programmes,
        },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "Enrolled", "On hold", "Completed", "Withdrawn"],
        },
      ]}
      exportFileName="students"
      pageSize={6}
    />
  )
}
