"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Pencil, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ExamType } from "@/lib/exam-rules"
import { formatDate, overlaps } from "@/lib/time"
import type { ExamOptions, ExamRow } from "@/server/modules/exams/exams"
import { saveExam } from "@/server/modules/exams/actions"

export const examTypes: ExamType[] = [
  "Written",
  "Practical",
  "Viva",
  "Presentation",
]

export type ExamFormProps = {
  /** Every exam, to show clashes and which units are already planned. */
  rows: ExamRow[]
  options: ExamOptions
  today: string
}

/** Where a new form starts: this batch and unit, or the first ones free. */
export type ExamStart = { batchId?: string; unit?: string; resit?: boolean }

const planned = (rows: ExamRow[], batchId: string, unit: string) =>
  rows.some(
    (r) => r.batchId === batchId && r.unit === unit && r.status !== "Cancelled",
  )

const roomLabel = (r: ExamOptions["rooms"][number]) =>
  r.seats === null ? r.name : `${r.name} · ${r.seats} seats`

/** The first unit of a batch without an exam yet. */
function firstUnit(
  rows: ExamRow[],
  batch: ExamOptions["batches"][number] | undefined,
) {
  if (!batch) return ""
  return (
    batch.units.find((u) => !planned(rows, batch.id, u)) ?? batch.units[0] ?? ""
  )
}

/** Schedule or change one exam. Mount it fresh for each opening. */
export function ExamForm({
  rows,
  options: { batches, rooms, people },
  today,
  exam,
  start = {},
  marksIn = false,
  onClose,
}: ExamFormProps & {
  /** The exam being changed; a new one when left out. */
  exam?: ExamRow
  start?: ExamStart
  /** Marks are entered: what they depend on can no longer change. */
  marksIn?: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const first = batches.find((b) => b.id === start.batchId) ?? batches[0]
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id
  const [d, setD] = useState(() =>
    exam
      ? {
          batchId: exam.batchId,
          unit: exam.unit,
          type: exam.type,
          date: exam.date,
          start: exam.start,
          end: exam.end,
          roomId: exam.roomId,
          invigilators: exam.invigilatorIds,
          maxMarks: String(exam.maxMarks),
          weight: String(exam.weight),
          resit: exam.attempt > 1,
        }
      : {
          batchId: first?.id ?? "",
          unit:
            first && start.unit && first.units.includes(start.unit)
              ? start.unit
              : firstUnit(rows, first),
          type: "Written" as ExamType,
          date: today,
          start: "10:00",
          end: "12:00",
          roomId: first?.roomId ?? "",
          invigilators: [] as string[],
          maxMarks: "100",
          weight: "40",
          resit: !!start.resit,
        },
  )
  const batch = batches.find((b) => b.id === d.batchId)
  const room = rooms.find((r) => r.id === d.roomId)
  const exists = !exam && planned(rows, d.batchId, d.unit)
  const resit = exam ? exam.attempt > 1 : exists && d.resit
  // A resit has fewer candidates than the batch; the server counts them.
  const candidates = resit ? exam?.candidates : batch?.candidates

  const clashes = useMemo(() => {
    const same = rows.filter(
      (r) =>
        r.id !== exam?.id &&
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
      r.invigilatorIds
        .filter((p) => d.invigilators.includes(p))
        .forEach((p) =>
          list.push(
            `${people.find((x) => x.id === p)?.name ?? p} invigilates ${r.batch} then`,
          ),
        ),
    )
    return list
  }, [rows, d, people, exam?.id])

  const marks = Number(d.maxMarks)
  const weight = Number(d.weight)
  /** What still has to be put right, in words. */
  const problems = [
    !batch && !exam && "Pick a batch.",
    !rooms.length
      ? "There are no rooms yet. Add one under Rooms."
      : !d.roomId && "Pick a room.",
    (!d.date || (d.date < today && d.date !== exam?.date)) &&
      "Pick a date from today on.",
    (!d.start || !d.end || d.start >= d.end) &&
      "The exam must end after it starts.",
    !d.invigilators.length && "Add at least one invigilator.",
    !(Number.isInteger(marks) && marks >= 1 && marks <= 1000) &&
      "Maximum marks must be between 1 and 1000.",
    !(d.weight !== "" && weight >= 0 && weight <= 100) &&
      "The exam's share must be between 0 and 100%.",
    exists &&
      !d.resit &&
      "This unit already has an exam. Tick “resit” for those who did not pass.",
    room?.seats != null &&
      candidates !== undefined &&
      candidates > room.seats &&
      `${room.name} seats ${room.seats}, but ${candidates} students sit this exam.`,
  ].filter((p): p is string => !!p)

  function save() {
    startSaving(async () => {
      const r = await saveExam({
        id: exam?.id,
        batchId: d.batchId,
        unit: d.unit,
        type: d.type,
        date: d.date,
        start: d.start,
        end: d.end,
        roomId: d.roomId,
        invigilatorIds: d.invigilators,
        maxMarks: marks,
        weight,
        resit,
      })
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(
        exam ? "Exam changed" : `Exam scheduled for ${batch?.code}`,
        {
          description: r.data.change
            ? `${formatDate(d.date)} ${d.start} · students, parents, trainers and invigilators are told.`
            : undefined,
        },
      )
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{exam ? "Change exam" : "Schedule exam"}</DialogTitle>
          <DialogDescription>
            {marksIn
              ? "Marks are in: only the date, time, room and invigilators can change."
              : "Room, batch and invigilators are checked for clashes."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ex-batch">Batch</FieldLabel>
            <Select
              value={d.batchId}
              disabled={marksIn || (exam?.attempt ?? 1) > 1}
              items={[
                ...batches.map((b) => ({ value: b.id, label: b.code })),
                // A finished batch is not offered for new exams.
                ...(exam && !batch
                  ? [{ value: exam.batchId, label: exam.batch }]
                  : []),
              ]}
              onValueChange={(v) => {
                const b = batches.find((x) => x.id === v)
                if (b)
                  setD({
                    ...d,
                    batchId: b.id,
                    unit: firstUnit(rows, b),
                    resit: false,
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
              disabled={marksIn}
              items={examTypes.map((t) => ({ value: t, label: t }))}
              onValueChange={(v) => v && setD({ ...d, type: v as ExamType })}
            >
              <SelectTrigger id="ex-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {examTypes.map((t) => (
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
              disabled={marksIn || !batch || (exam?.attempt ?? 1) > 1}
              items={(batch?.units ?? [d.unit]).map((u) => ({
                value: u,
                label: u,
              }))}
              onValueChange={(v) => v && setD({ ...d, unit: v, resit: false })}
            >
              <SelectTrigger id="ex-unit" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(batch?.units ?? []).map((u, i) => (
                  <SelectItem key={u} value={u}>
                    {i + 1}. {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {exists && (
            <label className="flex items-start gap-2 rounded-lg border p-3 text-sm sm:col-span-2">
              <Checkbox
                checked={d.resit}
                onCheckedChange={(c) => setD({ ...d, resit: !!c })}
              />
              <span>
                This is a resit
                <span className="block text-xs text-muted-foreground">
                  Only students who did not pass this unit sit it. Their best
                  result counts.
                </span>
              </span>
            </label>
          )}
          <Field>
            <FieldLabel htmlFor="ex-date">Date</FieldLabel>
            <Input
              id="ex-date"
              type="date"
              min={today}
              value={d.date}
              onChange={(e) => setD({ ...d, date: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ex-room">Room</FieldLabel>
            <Select
              value={d.roomId}
              items={rooms.map((r) => ({ value: r.id, label: roomLabel(r) }))}
              onValueChange={(v) => v && setD({ ...d, roomId: v })}
            >
              <SelectTrigger id="ex-room" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {roomLabel(r)}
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
          <Field>
            <FieldLabel htmlFor="ex-max">Maximum marks</FieldLabel>
            <Input
              id="ex-max"
              inputMode="numeric"
              disabled={marksIn}
              value={d.maxMarks}
              onChange={(e) =>
                setD({ ...d, maxMarks: e.target.value.replace(/\D/g, "") })
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ex-weight">
              Share of the unit result (%)
            </FieldLabel>
            <Input
              id="ex-weight"
              inputMode="numeric"
              disabled={marksIn}
              value={d.weight}
              onChange={(e) =>
                setD({ ...d, weight: e.target.value.replace(/\D/g, "") })
              }
            />
            <FieldDescription>The rest is coursework.</FieldDescription>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="ex-inv">Invigilators</FieldLabel>
            <Select
              value=""
              items={people.map((p) => ({ value: p.id, label: p.name }))}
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
                  .filter((p) => !d.invigilators.includes(p.id))
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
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
                    {nameOf(p)}
                    <button
                      type="button"
                      aria-label={`Remove ${nameOf(p)}`}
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
                <AlertTriangle className="size-3.5" /> Clash — change the time,
                room or invigilators
              </p>
              <ul className="list-disc pl-5">
                {clashes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {problems.length > 0 && (
          <p className="text-xs text-warning" role="status">
            {problems[0]}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={problems.length > 0 || clashes.length > 0 || saving}
            onClick={save}
          >
            {exam ? "Save changes" : "Schedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "Edit" on an exam's page. */
export function EditExam(
  props: ExamFormProps & { exam: ExamRow; marksIn: boolean },
) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Pencil /> Edit
      </Button>
      {open && <ExamForm {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
