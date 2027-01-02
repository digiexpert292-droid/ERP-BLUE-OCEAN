"use client"

import { useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { CalendarPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import {
  ExamForm,
  examTypes,
  type ExamFormProps,
} from "@/components/exams/exam-form"
import { examTone } from "@/components/exams/exam-ui"
import { sittingName, type ExamStatus } from "@/lib/exam-rules"
import { formatDate } from "@/lib/time"
import type { ExamRow } from "@/server/modules/exams/exams"

const columnsFor = (base: string): ColumnDef<ExamRow>[] => [
  {
    accessorKey: "date",
    header: ({ column }) => <SortableHeader column={column} title="Date" />,
    meta: { label: "Date" },
    cell: ({ row }) => (
      <div className="leading-tight whitespace-nowrap">
        <p className="font-medium">
          {formatDate(row.original.date, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
        </p>
        <p className="text-xs text-muted-foreground">
          {row.original.start}–{row.original.end}
        </p>
      </div>
    ),
  },
  {
    accessorKey: "unit",
    header: "Exam",
    cell: ({ row }) => (
      <Link href={`${base}/${row.original.id}`} className="block leading-tight">
        <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
          Unit {row.original.unitNo}: {sittingName(row.original)}
        </span>
        <span className="block text-xs text-muted-foreground">
          {row.original.batch} · {row.original.type} · {row.original.candidates}{" "}
          candidates
        </span>
      </Link>
    ),
  },
  { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
  { accessorKey: "type", header: "Type", filterFn: "equalsString" },
  { accessorKey: "room", header: "Room" },
  {
    accessorKey: "invigilators",
    header: "Invigilators",
    cell: ({ getValue }) => (
      <span className="text-muted-foreground">
        {getValue<string[]>().join(", ")}
      </span>
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    filterFn: "equalsString",
    cell: ({ getValue }) => (
      <StatusBadge
        status={getValue<string>()}
        tone={examTone[getValue<ExamStatus>()]}
      />
    ),
  },
]

export function ExamSchedule({
  rows,
  options,
  today,
  base = "/admin/exams",
}: ExamFormProps & {
  /** The portal's exam pages. */
  base?: string
}) {
  const router = useRouter()
  const params = useSearchParams()
  // "Schedule resit" on a result sheet links here with the batch and unit.
  const asked = params.get("batch")
  const [open, setOpen] = useState(!!asked)
  const { batches, canEdit } = options
  const columns = useMemo(() => columnsFor(base), [base])

  function close() {
    setOpen(false)
    if (asked) router.replace(base, { scroll: false })
  }

  return (
    <>
      {canEdit && (
        <div className="mb-3 flex justify-end">
          <Button disabled={!batches.length} onClick={() => setOpen(true)}>
            <CalendarPlus /> Schedule exam
          </Button>
        </div>
      )}
      <DataTable
        columns={columns}
        data={rows}
        searchPlaceholder="Search unit, batch, room, invigilator…"
        exportFileName="exam-schedule"
        columnVisibility={{ batch: false, type: false }}
        filters={[
          {
            columnId: "status",
            title: "Statuses",
            options: Object.keys(examTone),
          },
          {
            columnId: "batch",
            title: "Batches",
            options: [...new Set(rows.map((r) => r.batch))].sort(),
          },
          { columnId: "type", title: "Types", options: examTypes },
        ]}
      />
      {open && canEdit && (
        <ExamForm
          rows={rows}
          options={options}
          today={today}
          start={{
            batchId: asked ?? undefined,
            unit: params.get("unit") ?? undefined,
            resit: params.get("resit") === "1",
          }}
          onClose={close}
        />
      )}
    </>
  )
}
