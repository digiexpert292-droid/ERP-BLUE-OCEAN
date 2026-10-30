"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"

export type TrainerRow = {
  id: string
  name: string
  email: string
  type: string
  subjects: string
  batches: string
  batchCount: number
  hours: number
  city: string
  status: string
}

const columns: ColumnDef<TrainerRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Trainer" />,
    meta: { label: "Trainer" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.name}
        sub={row.original.email}
        href={`/admin/trainers/${row.original.id}`}
      />
    ),
  },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "type", header: "Contract", filterFn: "equalsString" },
  {
    accessorKey: "subjects",
    header: "Subjects",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "batches",
    header: "Batches",
    cell: ({ row }) =>
      row.original.batchCount ? (
        <span title={row.original.batches}>
          {row.original.batchCount} batch
          {row.original.batchCount > 1 ? "es" : ""}
        </span>
      ) : (
        <span className="text-muted-foreground">None</span>
      ),
  },
  {
    accessorKey: "hours",
    header: ({ column }) => (
      <SortableHeader column={column} title="Hours (Oct)" />
    ),
    meta: { label: "Hours (Oct)" },
    cell: ({ getValue }) => (
      <span className="tabular-nums">{getValue<number>()} h</span>
    ),
  },
  { accessorKey: "city", header: "City" },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={getValue<string>() === "Invited" ? "info" : undefined}
      />
    ),
  },
]

export function TrainersTable({ data }: { data: TrainerRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={data}
      columnVisibility={{ email: false }}
      searchPlaceholder="Search name, subject…"
      filters={[
        {
          columnId: "type",
          title: "Contracts",
          options: ["Full-time", "Visiting"],
        },
        {
          columnId: "status",
          title: "Statuses",
          options: ["Active", "Invited", "On leave"],
        },
      ]}
      exportFileName="trainers"
    />
  )
}
