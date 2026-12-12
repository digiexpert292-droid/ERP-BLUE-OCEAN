"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { staffDepartments } from "@/lib/validators/people"
import type { StaffRow } from "@/server/modules/staff/staff"

const columns: ColumnDef<StaffRow>[] = [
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
    cell: ({ row }) => (
      <span
        className={
          row.original.endingSoon
            ? "font-medium text-warning"
            : "text-muted-foreground"
        }
      >
        {row.original.contractEnd || "Permanent"}
      </span>
    ),
  },
  {
    accessorKey: "login",
    header: "Login",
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
        tone={
          getValue<string>() === "On leave"
            ? "warning"
            : getValue<string>() === "Invited"
              ? "info"
              : undefined
        }
      />
    ),
  },
]

export function StaffTable({ data }: { data: StaffRow[] }) {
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
          options: [...staffDepartments],
        },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "Invited", "On leave", "Inactive"],
        },
      ]}
      exportFileName="staff"
    />
  )
}
