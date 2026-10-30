"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney } from "@/lib/format"

export type EnrolmentRow = {
  id: string
  studentId: string
  student: string
  course: string
  batch: string
  intake: string
  date: string
  net: number
  discount: number
  status: string
}

const columns: ColumnDef<EnrolmentRow>[] = [
  {
    accessorKey: "id",
    header: "Enrolment",
    cell: ({ getValue }) => (
      <span className="font-mono text-xs">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "student",
    header: ({ column }) => <SortableHeader column={column} title="Student" />,
    meta: { label: "Student" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.student}
        sub={row.original.studentId}
        href={`/admin/students/${row.original.studentId}`}
      />
    ),
  },
  {
    accessorKey: "batch",
    header: "Course & batch",
    cell: ({ row }) => (
      <div className="leading-tight">
        <p>{row.original.batch}</p>
        <p className="text-xs text-muted-foreground">{row.original.course}</p>
      </div>
    ),
  },
  { accessorKey: "course", header: "Course" },
  { accessorKey: "intake", header: "Intake", filterFn: "equalsString" },
  {
    accessorKey: "date",
    header: "Date",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "net",
    header: ({ column }) => <SortableHeader column={column} title="Fee" />,
    meta: { label: "Net fee (PKR)" },
    cell: ({ row }) => (
      <div className="leading-tight tabular-nums">
        <p>{formatMoney(row.original.net)}</p>
        {row.original.discount > 0 && (
          <p className="text-xs text-success">
            −{formatMoney(row.original.discount)}
          </p>
        )}
      </div>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={getValue<string>() === "Pending payment" ? "warning" : undefined}
      />
    ),
  },
]

export function EnrolmentsTable({
  data,
  intakes,
}: {
  data: EnrolmentRow[]
  intakes: string[]
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      columnVisibility={{ course: false }}
      searchPlaceholder="Search student, batch, enrolment…"
      filters={[
        { columnId: "intake", title: "Intakes", options: intakes },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "Pending payment", "Completed", "Cancelled"],
        },
      ]}
      exportFileName="enrolments"
    />
  )
}
