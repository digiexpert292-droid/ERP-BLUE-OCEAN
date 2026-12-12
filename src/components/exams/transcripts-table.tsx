"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { gradeTone } from "@/components/exams/exam-ui"

export type TranscriptRow = {
  id: string
  studentNo: string
  name: string
  batch: string
  programme: string
  units: string
  credits: number
  average: number | null
  award: string
}

const columns: ColumnDef<TranscriptRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortableHeader column={column} title="Student" />,
    meta: { label: "Student" },
    cell: ({ row }) => (
      <PersonCell
        name={row.original.name}
        sub={row.original.studentNo}
        href={`/admin/exams/transcripts/${row.original.id}`}
      />
    ),
  },
  { accessorKey: "studentNo", header: "ID" },
  { accessorKey: "programme", header: "Programme", filterFn: "equalsString" },
  { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
  { accessorKey: "units", header: "Units passed" },
  {
    accessorKey: "credits",
    header: ({ column }) => <SortableHeader column={column} title="Credits" />,
    meta: { label: "Credits" },
  },
  {
    accessorKey: "average",
    header: ({ column }) => <SortableHeader column={column} title="Average" />,
    meta: { label: "Average" },
    cell: ({ getValue }) =>
      getValue<number | null>() !== null ? `${getValue<number>()}%` : "—",
  },
  {
    accessorKey: "award",
    header: "Award",
    cell: ({ getValue }) =>
      getValue<string>() === "In progress" ? (
        <span className="text-muted-foreground">In progress</span>
      ) : (
        <StatusBadge
          status={getValue<string>()}
          tone={gradeTone[getValue<string>()]}
        />
      ),
  },
  {
    id: "open",
    header: "",
    cell: ({ row }) => (
      <Link
        href={`/admin/exams/transcripts/${row.original.id}`}
        className="text-sm whitespace-nowrap text-ocean-600 hover:underline dark:text-wave-400"
      >
        View & print
      </Link>
    ),
  },
]

export function TranscriptsTable({
  data,
  programmes,
  batches,
}: {
  data: TranscriptRow[]
  programmes: string[]
  batches: string[]
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      searchPlaceholder="Search student or ID…"
      exportFileName="transcripts"
      columnVisibility={{ id: false }}
      filters={[
        { columnId: "programme", title: "Programmes", options: programmes },
        { columnId: "batch", title: "Batches", options: batches },
      ]}
    />
  )
}
