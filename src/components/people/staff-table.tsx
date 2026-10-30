"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import type { StaffMember } from "@/lib/mock/people"

const columns: ColumnDef<StaffMember>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Name" />,
    meta: { label: "Name" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.name}
        sub={row.original.email}
        href={`/admin/staff/${row.original.id}`}
      />
    ),
  },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "designation", header: "Designation" },
  { accessorKey: "department", header: "Department", filterFn: "equalsString" },
  {
    accessorKey: "phone",
    header: "Phone",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  { accessorKey: "joined", header: "Joined" },
  {
    accessorKey: "contractEnd",
    header: "Contract ends",
    cell: ({ getValue }) => {
      const v = getValue<string>()
      return (
        <span
          className={
            v === "Nov 2026"
              ? "font-medium text-warning"
              : "text-muted-foreground"
          }
        >
          {v}
        </span>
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
        tone={getValue<string>() === "On leave" ? "warning" : undefined}
      />
    ),
  },
]

export function StaffTable({ data }: { data: StaffMember[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      columnVisibility={{ email: false }}
      searchPlaceholder="Search name, designation…"
      filters={[
        {
          columnId: "department",
          title: "Departments",
          options: [
            "Management",
            "Academics",
            "Accounts",
            "Front desk",
            "HR",
            "Support",
          ],
        },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "On leave", "Inactive"],
        },
      ]}
      exportFileName="staff"
    />
  )
}
