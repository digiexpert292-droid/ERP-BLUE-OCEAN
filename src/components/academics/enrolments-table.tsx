"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { EnrolmentRow } from "@/server/modules/enrolments/enrolments"

export type { EnrolmentRow }

const columns: ColumnDef<EnrolmentRow>[] = [
  {
    accessorKey: "student",
    header: ({ column }) => <SortableHeader column={column} title="Student" />,
    meta: { label: "Student" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.student}
        sub={row.original.studentNo}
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
  { accessorKey: "studentNo", header: "Student ID" },
  { accessorKey: "intake", header: "Intake", filterFn: "equalsString" },
  {
    accessorKey: "date",
    header: "Date",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={getValue<string>() === "Awaiting payment" ? "warning" : undefined}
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
      columnVisibility={{ course: false, studentNo: false }}
      searchPlaceholder="Search student, batch…"
      filters={[
        { columnId: "intake", title: "Intakes", options: intakes },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "Awaiting payment", "Completed", "Cancelled"],
        },
      ]}
      exportFileName="enrolments"
    />
  )
}
