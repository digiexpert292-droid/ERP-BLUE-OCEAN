"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { AlertTriangle, CalendarPlus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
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
import { DataTable, SortableHeader } from "@/components/shared/data-table"
import { StatusBadge } from "@/components/shared/status-badge"
import { examTone } from "@/components/exams/exam-ui"
import type { ExamStatus, ExamType } from "@/lib/mock/exams"
import { TODAY, formatDate, overlaps } from "@/lib/time"

export type ExamRow = {
  id: string
  batchId: string
  batch: string
  unit: string
  unitNo: number
  type: ExamType
  date: string
  start: string
  end: string
  roomId: string
  room: string
  invigilators: string[]
  candidates: number
  status: ExamStatus
}

export type BatchOption = {
  id: string
  code: string
  units: string[]
  roomId: string
  candidates: number
}

const types: ExamType[] = ["Written", "Practical", "Viva", "Presentation"]

const columns: ColumnDef<ExamRow>[] = [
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
          {row.original.start}–{row.original.end} PKT
        </p>
      </div>
    ),
  },
  {
    accessorKey: "unit",
    header: "Exam",
    cell: ({ row }) => (
      <Link
        href={`/admin/exams/${row.original.id}`}
        className="block leading-tight"
      >
        <span className="font-medium hover:text-ocean-500 dark:hover:text-wave-400">
          Unit {row.original.unitNo}: {row.original.unit}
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
  initial,
  batches,
  rooms,
  people,
}: {
  initial: ExamRow[]
  batches: BatchOption[]
  rooms: { id: string; name: string }[]
  people: string[]
}) {
  const [rows, setRows] = useState(initial)
  const [open, setOpen] = useState(false)
  const first = batches[0]!
  const [d, setD] = useState({
    batchId: first.id,
    unit: first.units[0]!,
    type: "Written" as ExamType,
    date: TODAY,
    start: "10:00",
    end: "12:00",
    roomId: first.roomId,
    invigilators: [] as string[],
  })
  const batch = batches.find((b) => b.id === d.batchId)!

  const clashes = useMemo(() => {
    const same = rows.filter(
      (r) =>
        r.status !== "Cancelled" &&
        r.date === d.date &&
        overlaps(r.start, r.end, d.start, d.end),
    )
    const list: string[] = []
    same
      .filter((r) => r.roomId === d.roomId)
      .forEach((r) => list.push(`${r.room} has ${r.batch} · ${r.unit}`))
    same
      .filter((r) => r.batchId === d.batchId)
      .forEach((r) => list.push(`${r.batch} already sits ${r.unit}`))
    same.forEach((r) =>
      r.invigilators
        .filter((p) => d.invigilators.includes(p))
        .forEach((p) => list.push(`${p} invigilates ${r.batch} then`)),
    )
    return list
  }, [rows, d])

  const valid =
    d.date >= TODAY &&
    d.start < d.end &&
    d.invigilators.length > 0 &&
    clashes.length === 0

  function save() {
    const room = rooms.find((r) => r.id === d.roomId)!
    const unitNo = batch.units.indexOf(d.unit) + 1
    setRows((list) =>
      [
        ...list,
        {
          id: `EX-new-${list.length}`,
          batchId: batch.id,
          batch: batch.code,
          unit: d.unit,
          unitNo,
          type: d.type,
          date: d.date,
          start: d.start,
          end: d.end,
          roomId: room.id,
          room: room.name,
          invigilators: d.invigilators,
          candidates: batch.candidates,
          status: "Scheduled" as const,
        },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    )
    toast.success(`Exam scheduled for ${batch.code}`, {
      description: `${formatDate(d.date)} ${d.start}. Added to the calendar; ${batch.candidates} students and invigilators notified. (Demo)`,
    })
    setOpen(false)
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <CalendarPlus /> Schedule exam
        </Button>
      </div>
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
            options: batches.map((b) => b.code),
          },
          { columnId: "type", title: "Types", options: types },
        ]}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule exam</DialogTitle>
            <DialogDescription>
              Room, batch and invigilators are checked for clashes. Times are
              campus time (PKT).
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ex-batch">Batch</FieldLabel>
              <Select
                value={d.batchId}
                items={batches.map((b) => ({ value: b.id, label: b.code }))}
                onValueChange={(v) => {
                  const b = batches.find((x) => x.id === v)
                  if (b)
                    setD({
                      ...d,
                      batchId: b.id,
                      unit: b.units[0]!,
                      roomId: b.roomId,
                    })
                }}
              >
                <SelectTrigger id="ex-batch" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-type">Type</FieldLabel>
              <Select
                value={d.type}
                items={types.map((t) => ({ value: t, label: t }))}
                onValueChange={(v) => v && setD({ ...d, type: v as ExamType })}
              >
                <SelectTrigger id="ex-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {types.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ex-unit">Unit</FieldLabel>
              <Select
                value={d.unit}
                items={batch.units.map((u) => ({ value: u, label: u }))}
                onValueChange={(v) => v && setD({ ...d, unit: v })}
              >
                <SelectTrigger id="ex-unit" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {batch.units.map((u, i) => (
                    <SelectItem key={u} value={u}>
                      {i + 1}. {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-date">Date</FieldLabel>
              <Input
                id="ex-date"
                type="date"
                min={TODAY}
                value={d.date}
                onChange={(e) => setD({ ...d, date: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-room">Room</FieldLabel>
              <Select
                value={d.roomId}
                items={rooms.map((r) => ({ value: r.id, label: r.name }))}
                onValueChange={(v) => v && setD({ ...d, roomId: v })}
              >
                <SelectTrigger id="ex-room" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-start">Starts</FieldLabel>
              <Input
                id="ex-start"
                type="time"
                value={d.start}
                onChange={(e) => setD({ ...d, start: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ex-end">Ends</FieldLabel>
              <Input
                id="ex-end"
                type="time"
                value={d.end}
                onChange={(e) => setD({ ...d, end: e.target.value })}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="ex-inv">Invigilators</FieldLabel>
              <Select
                value=""
                items={people.map((p) => ({ value: p, label: p }))}
                onValueChange={(v) =>
                  v &&
                  !d.invigilators.includes(v) &&
                  setD({ ...d, invigilators: [...d.invigilators, v] })
                }
              >
                <SelectTrigger id="ex-inv" className="w-full">
                  <SelectValue placeholder="Add invigilator" />
                </SelectTrigger>
                <SelectContent>
                  {people
                    .filter((p) => !d.invigilators.includes(p))
                    .map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {d.invigilators.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {d.invigilators.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs"
                    >
                      {p}
                      <button
                        type="button"
                        aria-label={`Remove ${p}`}
                        onClick={() =>
                          setD({
                            ...d,
                            invigilators: d.invigilators.filter((x) => x !== p),
                          })
                        }
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Field>
            {clashes.length > 0 && (
              <div className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive sm:col-span-2">
                <p className="mb-1 flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="size-3.5" /> Clash — change the
                  time, room or invigilators
                </p>
                <ul className="list-disc pl-5">
                  {clashes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={save}>
              Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
