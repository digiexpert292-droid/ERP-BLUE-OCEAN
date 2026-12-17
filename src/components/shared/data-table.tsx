"use client"

import { Suspense, useState } from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type Row,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Download,
  Search,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { ViewToggle, type RecordView } from "@/components/shared/view-toggle"

const ALL = "__all__"

export type DataTableFilter = {
  columnId: string
  title: string
  options: string[]
}

type DataTableProps<TData> = {
  columns: ColumnDef<TData>[]
  data: TData[]
  searchPlaceholder?: string
  /** Select filters shown in the toolbar; give those columns `filterFn: "equalsString"`. */
  filters?: DataTableFilter[]
  /** When set, a CSV export button is shown and downloads `<name>.csv`. */
  exportFileName?: string
  pageSize?: number
  emptyMessage?: string
  /** Hide the toolbar for small embedded tables. */
  toolbar?: boolean
  /** Columns to hide but keep searchable and in the CSV export, e.g. `{ id: false }`. */
  columnVisibility?: VisibilityState
  /** How records show first; people can switch between list and grid. */
  defaultView?: RecordView
}

/**
 * TanStack Table reads the clock while rendering, which Next.js cannot prerender,
 * so the table streams in behind a skeleton.
 */
export function DataTable<TData>(props: DataTableProps<TData>) {
  return (
    <Suspense fallback={<DataTableSkeleton rows={props.pageSize ?? 10} />}>
      <DataTableInner {...props} />
    </Suspense>
  )
}

function DataTableSkeleton({ rows }: { rows: number }) {
  return (
    <div className="grid gap-3">
      <Skeleton className="h-9 w-full max-w-xs" />
      <div className="grid gap-2 rounded-xl border bg-card p-4">
        {Array.from({ length: Math.min(rows, 6) }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    </div>
  )
}

function DataTableInner<TData>({
  columns,
  data,
  searchPlaceholder = "Search…",
  filters = [],
  exportFileName,
  pageSize = 10,
  emptyMessage = "No records found.",
  toolbar = true,
  columnVisibility,
  defaultView = "list",
}: DataTableProps<TData>) {
  const [view, setView] = useState<RecordView>(defaultView)
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState("")

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table is the intended table engine
  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, globalFilter },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize }, columnVisibility },
  })

  const rows = table.getRowModel().rows
  const filteredCount = table.getFilteredRowModel().rows.length
  const { pageIndex } = table.getState().pagination
  const from = filteredCount === 0 ? 0 : pageIndex * pageSize + 1
  const to = Math.min((pageIndex + 1) * pageSize, filteredCount)

  function exportCsv() {
    const cols = table
      .getAllLeafColumns()
      .filter((c) => c.accessorFn !== undefined)
    const header = cols.map((c) => csvCell(headerText(c)))
    const body = table
      .getFilteredRowModel()
      .rows.map((r) => cols.map((c) => csvCell(r.getValue(c.id))).join(","))
    const blob = new Blob([[header.join(","), ...body].join("\n")], {
      type: "text/csv;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${exportFileName}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-3">
      {toolbar && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:max-w-xs sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search table"
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((f) => (
              <ColumnSelectFilter
                key={f.columnId}
                filter={f}
                column={table.getColumn(f.columnId)}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
            {exportFileName && (
              <Button variant="outline" onClick={exportCsv}>
                <Download /> Export
              </Button>
            )}
            <ViewToggle view={view} onChange={setView} />
          </div>
        </div>
      )}

      {view === "grid" ? (
        <RecordGrid rows={rows} emptyMessage={emptyMessage} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader className="bg-muted/50">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-10 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={table.getVisibleLeafColumns().length}
                    className="h-28 text-center text-muted-foreground"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {filteredCount > pageSize && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {from}–{to} of {filteredCount}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft />
            </Button>
            <span className="px-2 tabular-nums">
              {pageIndex + 1} / {table.getPageCount()}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Grid view: one card per record. The first column is the card's heading,
 * columns with data become label–value lines, and the rest (buttons, links)
 * sit at the bottom.
 */
function RecordGrid<TData>({
  rows,
  emptyMessage,
}: {
  rows: Row<TData>[]
  emptyMessage: string
}) {
  if (!rows.length)
    return (
      <div className="grid h-28 place-items-center rounded-xl border bg-card text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    )
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => {
        const [first, ...rest] = row.getVisibleCells()
        const fields = rest.filter((c) => c.column.accessorFn !== undefined)
        const actions = rest.filter((c) => c.column.accessorFn === undefined)
        return (
          <Card key={row.id} className="gap-3 p-4">
            {first && (
              <div className="min-w-0 font-medium">
                {flexRender(first.column.columnDef.cell, first.getContext())}
              </div>
            )}
            {fields.length > 0 && (
              <dl className="grid gap-1.5 text-sm">
                {fields.map((cell) => (
                  <div
                    key={cell.id}
                    className="flex items-start justify-between gap-3"
                  >
                    <dt className="shrink-0 text-xs text-muted-foreground">
                      {headerText(cell.column)}
                    </dt>
                    <dd className="min-w-0 text-right">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {actions.length > 0 && (
              <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t pt-3">
                {actions.map((cell) => (
                  <div key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
}

function ColumnSelectFilter<TData>({
  filter,
  column,
}: {
  filter: DataTableFilter
  column?: Column<TData, unknown>
}) {
  const value = (column?.getFilterValue() as string | undefined) ?? ALL
  const items = [
    { value: ALL, label: `All ${filter.title.toLowerCase()}` },
    ...filter.options.map((o) => ({ value: o, label: o })),
  ]

  return (
    <Select
      value={value}
      items={items}
      onValueChange={(v) =>
        column?.setFilterValue(!v || v === ALL ? undefined : v)
      }
    >
      <SelectTrigger aria-label={filter.title} className="h-9 min-w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Sortable column header: `header: ({ column }) => <SortableHeader column={column} title="Name" />` */
export function SortableHeader<TData>({
  column,
  title,
  className,
}: {
  column: Column<TData, unknown>
  title: string
  className?: string
}) {
  const sorted = column.getIsSorted()
  const Icon =
    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "-ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 uppercase hover:text-foreground",
        className,
      )}
    >
      {title}
      <Icon className="size-3.5" />
    </button>
  )
}

function headerText<TData>(column: Column<TData, unknown>) {
  const header = column.columnDef.header
  return typeof header === "string"
    ? header
    : ((column.columnDef.meta as { label?: string })?.label ??
        humanize(column.id))
}

/** "dueDate" / "due_date" → "Due date". */
function humanize(id: string) {
  const words = id
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
