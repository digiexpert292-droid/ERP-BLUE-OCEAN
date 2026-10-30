"use client"

import { useState } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { TODAY, addDays, formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export type AssignmentRow = {
  id: string
  title: string
  batch: string
  unit: string
  due: string
  submitted: number
  marked: number
  students: number
  status: string
}

export type BatchUnits = { id: string; code: string; units: string[] }

function columns(hrefBase: string): ColumnDef<AssignmentRow>[] {
  return [
    {
      accessorKey: "title",
      header: ({ column }) => (
        <SortableHeader column={column} title="Assignment" />
      ),
      meta: { label: "Assignment" },
      cell: ({ row }) => (
        <Link
          href={`${hrefBase}/${row.original.id}`}
          className="block leading-tight"
        >
          <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
            {row.original.title}
          </span>
          <span className="block text-xs text-muted-foreground">
            {row.original.unit}
          </span>
        </Link>
      ),
    },
    { accessorKey: "batch", header: "Batch", filterFn: "equalsString" },
    {
      accessorKey: "due",
      header: ({ column }) => <SortableHeader column={column} title="Due" />,
      meta: { label: "Due" },
      cell: ({ getValue }) => {
        const d = getValue<string>()
        const soon = d >= TODAY && d <= addDays(TODAY, 3)
        return (
          <span
            className={cn(
              "whitespace-nowrap",
              soon && "font-medium text-warning",
            )}
          >
            {formatDate(d)}
          </span>
        )
      },
    },
    {
      accessorKey: "submitted",
      header: "Submissions",
      cell: ({ row }) => {
        const { submitted, marked, students } = row.original
        return (
          <div className="text-xs leading-tight tabular-nums">
            <p>
              <span className="font-medium">{submitted}</span>/{students}{" "}
              submitted
            </p>
            <p className="text-muted-foreground">{marked} marked</p>
          </div>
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
          tone={getValue<string>() === "Closed" ? "neutral" : undefined}
        />
      ),
    },
  ]
}

export function AssignmentsManager({
  rows: initial,
  batches,
  hrefBase,
  canCreate = true,
}: {
  rows: AssignmentRow[]
  batches: BatchUnits[]
  hrefBase: string
  canCreate?: boolean
}) {
  const [rows, setRows] = useState(initial)
  const [open, setOpen] = useState(false)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [unit, setUnit] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [instructions, setInstructions] = useState("")
  const [due, setDue] = useState(addDays(TODAY, 14))
  const [maxMarks, setMaxMarks] = useState("100")
  const [publish, setPublish] = useState(true)

  const batch = batches.find((b) => b.id === batchId)
  const valid =
    !!batch &&
    !!unit &&
    title.trim().length >= 3 &&
    due > TODAY &&
    Number(maxMarks) > 0
  const batchItems = batches.map((b) => ({ value: b.id, label: b.code }))
  const unitItems = (batch?.units ?? []).map((u) => ({ value: u, label: u }))

  function create() {
    setRows((r) => [
      {
        id: `new-${r.length}`,
        title: title.trim(),
        batch: batch!.code,
        unit: unit!,
        due,
        submitted: 0,
        marked: 0,
        students: 0,
        status: publish ? "Published" : "Draft",
      },
      ...r,
    ])
    toast.success(
      publish ? "Assignment published" : "Assignment saved as draft",
      {
        description: publish
          ? "Students in the batch are notified. (Demo)"
          : undefined,
      },
    )
    setOpen(false)
    setTitle("")
    setInstructions("")
  }

  return (
    <>
      {canCreate && (
        <div className="mb-4 flex justify-end">
          <Button onClick={() => setOpen(true)}>
            <Plus /> New assignment
          </Button>
        </div>
      )}
      <Card className="gap-0 py-0">
        <CardContent className="p-4">
          <DataTable
            columns={columns(hrefBase)}
            data={rows}
            searchPlaceholder="Search assignment or unit…"
            filters={[
              {
                columnId: "batch",
                title: "Batches",
                options: [...new Set(rows.map((r) => r.batch))],
              },
              {
                columnId: "status",
                title: "Statuses",
                options: ["Draft", "Published", "Closed"],
              },
            ]}
            exportFileName="assignments"
          />
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New assignment</DialogTitle>
            <DialogDescription>
              Students upload one file; late submissions are flagged
              automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="as-batch">Batch</FieldLabel>
              <Select
                value={batchId}
                items={batchItems}
                onValueChange={(v) => {
                  setBatchId(v)
                  setUnit(null)
                }}
              >
                <SelectTrigger id="as-batch" className="w-full">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent>
                  {batchItems.map((b) => (
                    <SelectItem key={b.value} value={b.value}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="as-unit">Unit</FieldLabel>
              <Select
                value={unit}
                items={unitItems}
                disabled={!batch}
                onValueChange={(v) => setUnit(v)}
              >
                <SelectTrigger id="as-unit" className="w-full">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {unitItems.map((u) => (
                    <SelectItem key={u.value} value={u.value}>
                      {u.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="as-title">Title</FieldLabel>
              <Input
                id="as-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="as-ins">Instructions</FieldLabel>
              <Textarea
                id="as-ins"
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="as-due">Due date</FieldLabel>
              <Input
                id="as-due"
                type="date"
                min={addDays(TODAY, 1)}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="as-max">Max marks</FieldLabel>
              <Input
                id="as-max"
                inputMode="numeric"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm sm:col-span-2">
              <span>
                <span className="font-medium">Publish now</span>
                <span className="block text-xs text-muted-foreground">
                  Off saves a draft only you can see.
                </span>
              </span>
              <Switch checked={publish} onCheckedChange={setPublish} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={create}>
              {publish ? "Publish" : "Save draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
