"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge, type StatusTone } from "@/components/shared/status-badge"
import { formatDate } from "@/lib/time"

export type QuizRow = {
  id: string
  title: string
  batch: string
  questions: number
  marks: number
  timeLimit: number
  opens: string
  closes: string
  attempts: number
  status: string
  createdBy: string
}

const tones: Record<string, StatusTone> = {
  Draft: "neutral",
  "Pending approval": "warning",
  Published: "success",
  Closed: "neutral",
}

export function QuizzesTable({
  data,
  hrefBase,
}: {
  data: QuizRow[]
  hrefBase: string
}) {
  const columns: ColumnDef<QuizRow>[] = [
    {
      accessorKey: "title",
      header: ({ column }) => <SortableHeader column={column} title="Quiz" />,
      meta: { label: "Quiz" },
      cell: ({ row }) => (
        <Link
          href={`${hrefBase}/${row.original.id}`}
          className="block leading-tight"
        >
          <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
            {row.original.title}
          </span>
          <span className="block text-xs text-muted-foreground">
            by {row.original.createdBy}
          </span>
        </Link>
      ),
    },
    { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
    {
      accessorKey: "questions",
      header: "Questions",
      cell: ({ row }) => (
        <span className="text-xs tabular-nums">
          {row.original.questions} · {row.original.marks} marks ·{" "}
          {row.original.timeLimit} min
        </span>
      ),
    },
    {
      accessorKey: "opens",
      header: "Open window",
      cell: ({ row }) => (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {formatDate(row.original.opens, { day: "numeric", month: "short" })} –{" "}
          {formatDate(row.original.closes, { day: "numeric", month: "short" })}
        </span>
      ),
    },
    {
      accessorKey: "attempts",
      header: "Attempts",
      cell: ({ getValue }) => (
        <span className="tabular-nums">{getValue<number>()}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      filterFn: "equalsString",
      cell: ({ getValue }) => (
        <StatusBadge
          status={getValue<string>()}
          tone={tones[getValue<string>()]}
        />
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={data}
      searchPlaceholder="Search quiz…"
      filters={[
        {
          columnId: "batch",
          title: "Batches",
          options: [...new Set(data.map((d) => d.batch))],
        },
        { columnId: "status", title: "Statuses", options: Object.keys(tones) },
      ]}
      exportFileName="quizzes"
    />
  )
}
