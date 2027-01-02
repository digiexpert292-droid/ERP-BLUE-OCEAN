"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { CreditCard, Eye, MoreHorizontal, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { PersonCell } from "@/components/shared/person-cell"
import { StatusBadge } from "@/components/shared/status-badge"
import { formatMoney } from "@/lib/format"
import { studentStages, type StudentStage } from "@/lib/student-stage"
import { cn } from "@/lib/utils"
import type { StudentListRow } from "@/server/modules/students/students"

export type StudentRow = StudentListRow

const ALL = "All"
type Tab = typeof ALL | StudentStage

function RowActions({ row, canEnrol }: { row: StudentRow; canEnrol: boolean }) {
  const router = useRouter()
  const profile = `/admin/students/${row.id}`
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Actions for ${row.name}`}
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => router.push(profile)}>
            <Eye /> Open profile
          </DropdownMenuItem>
          {canEnrol && row.status === "Not enrolled" && (
            <DropdownMenuItem
              onClick={() =>
                router.push(`/admin/enrolments/new?student=${row.id}`)
              }
            >
              <UserPlus /> Enrol in a batch
            </DropdownMenuItem>
          )}
          {row.feeStatus !== "—" && row.feeStatus !== "No fees" && (
            <DropdownMenuItem
              onClick={() => router.push(`${profile}?tab=fees`)}
            >
              <CreditCard /> Fees & payments
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function columnsFor(canEnrol: boolean): ColumnDef<StudentRow>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <SortableHeader column={column} title="Student" />
      ),
      meta: { label: "Student" },
      cell: ({ row }) => (
        <PersonCell
          name={row.original.name}
          sub={row.original.studentNo}
          href={`/admin/students/${row.original.id}`}
        />
      ),
    },
    { accessorKey: "studentNo", header: "ID" },
    {
      accessorKey: "phone",
      header: "Phone",
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {getValue<string>()}
        </span>
      ),
    },
    {
      accessorKey: "programme",
      header: "Programme",
      filterFn: "equalsString",
    },
    {
      accessorKey: "batch",
      header: "Batch",
      cell: ({ row }) =>
        row.original.intake ? (
          <div className="leading-tight">
            <p className="font-medium">{row.original.batch}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.intake}
            </p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { accessorKey: "intake", header: "Intake" },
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
      cell: ({ row }) =>
        row.original.feeStatus === "No fees" ||
        row.original.feeStatus === "—" ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <div className="leading-tight">
            <StatusBadge status={row.original.feeStatus} />
            {row.original.balance > 0 && (
              <p className="mt-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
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
      cell: ({ getValue }) => <StatusBadge status={getValue<string>()} />,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <RowActions row={row.original} canEnrol={canEnrol} />
        </div>
      ),
    },
  ]
}

// ID, intake and balance stay searchable/exportable but are shown inside other cells.
const hidden = {
  studentNo: false,
  intake: false,
  balance: false,
  currency: false,
}

/**
 * The students list: a tab per workflow stage (with counts), then search,
 * filters and the table. Each row has its next actions in a menu.
 */
export function StudentsTable({
  data,
  programmes,
  canEnrol,
}: {
  data: StudentRow[]
  programmes: string[]
  canEnrol: boolean
}) {
  const [tab, setTab] = useState<Tab>(ALL)
  const counts = useMemo(() => {
    const c = new Map<Tab, number>([[ALL, data.length]])
    for (const s of data) c.set(s.status, (c.get(s.status) ?? 0) + 1)
    return c
  }, [data])
  // Stages nobody is in stay hidden, except the main three.
  const tabs: Tab[] = [
    ALL,
    ...studentStages.filter(
      (s) =>
        counts.has(s) ||
        s === "Not enrolled" ||
        s === "Awaiting payment" ||
        s === "Active",
    ),
  ]
  const rows = tab === ALL ? data : data.filter((s) => s.status === tab)
  const columns = useMemo(() => columnsFor(canEnrol), [canEnrol])

  return (
    <div className="grid gap-4">
      <div
        role="tablist"
        aria-label="Student status"
        className="-mx-1 flex gap-1 overflow-x-auto border-b px-1"
      >
        {tabs.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              tab === t
                ? "border-navy-700 text-foreground dark:border-wave-400"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t === ALL ? "All students" : t}
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                tab === t
                  ? "bg-navy-700 text-white dark:bg-wave-400 dark:text-navy-950"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {counts.get(t) ?? 0}
            </span>
          </button>
        ))}
      </div>
      <DataTable
        key={tab}
        columns={columns}
        data={rows}
        columnVisibility={hidden}
        searchPlaceholder="Search name, ID, phone, batch…"
        filters={[
          { columnId: "programme", title: "Programmes", options: programmes },
          {
            columnId: "feeStatus",
            title: "Fee statuses",
            options: ["Paid", "Due", "Partial", "Overdue"],
          },
        ]}
        emptyMessage={
          tab === ALL
            ? "No students found."
            : `No students are ${tab.toLowerCase()}.`
        }
        exportFileName="students"
      />
    </div>
  )
}
