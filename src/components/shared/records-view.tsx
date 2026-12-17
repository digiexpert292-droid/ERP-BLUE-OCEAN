"use client"

import type { ReactNode } from "react"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { RecordView } from "@/components/shared/view-toggle"
import { cn } from "@/lib/utils"

export type RecordField<T> = {
  label: string
  cell: (item: T) => ReactNode
  /** Right-aligned in the list (amounts, counts). */
  numeric?: boolean
  /** Shown only in the list, e.g. a detail the card already has. */
  listOnly?: boolean
}

/**
 * The same records as a table (list) or as cards (grid). The card shows
 * `title`, then each field as a label–value line, then `actions`.
 */
export function RecordsView<T>({
  view,
  items,
  rowKey,
  title,
  fields,
  actions,
  titleLabel = "Name",
  className,
}: {
  view: RecordView
  items: T[]
  rowKey: (item: T) => string
  title: (item: T) => ReactNode
  fields: RecordField<T>[]
  actions?: (item: T) => ReactNode
  titleLabel?: string
  className?: string
}) {
  if (view === "grid")
    return (
      <div
        className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3", className)}
      >
        {items.map((item) => (
          <Card key={rowKey(item)} className="gap-3 p-4">
            <div className="min-w-0 font-medium">{title(item)}</div>
            <dl className="grid gap-1.5 text-sm">
              {fields
                .filter((f) => !f.listOnly)
                .map((f) => (
                  <div
                    key={f.label}
                    className="flex items-start justify-between gap-3"
                  >
                    <dt className="shrink-0 text-xs text-muted-foreground">
                      {f.label}
                    </dt>
                    <dd className="min-w-0 text-right">{f.cell(item)}</dd>
                  </div>
                ))}
            </dl>
            {actions && (
              <div className="mt-auto flex flex-wrap items-center justify-end gap-1 border-t pt-2">
                {actions(item)}
              </div>
            )}
          </Card>
        ))}
      </div>
    )

  return (
    <div
      className={cn("overflow-hidden rounded-xl border bg-card", className)}
    >
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-10 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {titleLabel}
            </TableHead>
            {fields.map((f) => (
              <TableHead
                key={f.label}
                className={cn(
                  "h-10 text-xs font-semibold tracking-wide text-muted-foreground uppercase",
                  f.numeric && "text-right",
                )}
              >
                {f.label}
              </TableHead>
            ))}
            {actions && (
              <TableHead className="w-px">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={rowKey(item)}>
              <TableCell className="py-3 font-medium">{title(item)}</TableCell>
              {fields.map((f) => (
                <TableCell
                  key={f.label}
                  className={cn("py-3", f.numeric && "text-right tabular-nums")}
                >
                  {f.cell(item)}
                </TableCell>
              ))}
              {actions && (
                <TableCell className="py-3">
                  <div className="flex items-center justify-end gap-1">
                    {actions(item)}
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
