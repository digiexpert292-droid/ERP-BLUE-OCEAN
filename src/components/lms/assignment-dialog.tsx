"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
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
import { addDays } from "@/lib/time"
import { saveAssignment } from "@/server/modules/lms/actions"
import type { BatchUnits } from "@/server/modules/lms/assignments"

/** The fields of an assignment being edited (absent for a new one). */
export type AssignmentValues = {
  id: string
  batchId: string
  unit: string
  title: string
  instructions: string
  due: string
  maxMarks: number
  rubricId: string | null
  allowLate: boolean
  latePenaltyPercent: number
  status: "Draft" | "Published"
}

/** New assignment, or edit one (`initial`), saved to the database. */
export function AssignmentDialog({
  open,
  onOpenChange,
  batches,
  rubrics,
  today,
  initial,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  batches: BatchUnits[]
  rubrics: { id: string; title: string }[]
  today: string
  initial?: AssignmentValues
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && (
          <Form
            batches={batches}
            rubrics={rubrics}
            today={today}
            initial={initial}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Form({
  batches,
  rubrics,
  today,
  initial,
  onDone,
}: {
  batches: BatchUnits[]
  rubrics: { id: string; title: string }[]
  today: string
  initial?: AssignmentValues
  onDone: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [batchId, setBatchId] = useState<string | null>(
    initial?.batchId ?? null,
  )
  const [unit, setUnit] = useState<string | null>(initial?.unit ?? null)
  const [title, setTitle] = useState(initial?.title ?? "")
  const [instructions, setInstructions] = useState(initial?.instructions ?? "")
  const [due, setDue] = useState(initial?.due ?? addDays(today, 14))
  const [maxMarks, setMaxMarks] = useState(String(initial?.maxMarks ?? 100))
  const [rubricId, setRubricId] = useState(initial?.rubricId ?? "none")
  const [allowLate, setAllowLate] = useState(initial?.allowLate ?? false)
  const [penalty, setPenalty] = useState(
    String(initial?.latePenaltyPercent ?? 10),
  )
  const [publish, setPublish] = useState(
    initial ? initial.status === "Published" : true,
  )

  const batch = batches.find((b) => b.id === batchId)
  // The first thing still missing, said next to the button it keeps off.
  const missing = !batch
    ? "Choose a batch."
    : !unit
      ? "Choose a unit."
      : title.trim().length < 3
        ? "Give a title of at least 3 characters."
        : !due
          ? "Choose a due date."
          : !(Number(maxMarks) > 0)
            ? "Max marks must be more than 0."
            : null
  const batchItems = batches.map((b) => ({ value: b.id, label: b.code }))
  const unitItems = (batch?.units ?? []).map((u) => ({ value: u, label: u }))
  const rubricItems = [
    { value: "none", label: "No rubric" },
    ...rubrics.map((r) => ({ value: r.id, label: r.title })),
  ]

  function save() {
    startTransition(async () => {
      const result = await saveAssignment({
        id: initial?.id,
        batchId,
        unit,
        title,
        instructions,
        due,
        maxMarks: Number(maxMarks),
        rubricId: rubricId === "none" ? null : rubricId,
        allowLate,
        latePenaltyPercent: Number(penalty || 0),
        status: publish ? "Published" : "Draft",
      })
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        toast.error(result.error)
        return
      }
      toast.success(
        initial
          ? "Assignment saved"
          : publish
            ? "Assignment published"
            : "Assignment saved as draft",
      )
      onDone()
      router.refresh()
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {initial ? "Edit assignment" : "New assignment"}
        </DialogTitle>
        <DialogDescription>
          Students upload one file and can replace it until it is marked.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="as-batch">Batch</FieldLabel>
          <Select
            value={batchId}
            items={batchItems}
            disabled={!!initial}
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
          <FieldError errors={errors.unit?.map((message) => ({ message }))} />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="as-title">Title</FieldLabel>
          <Input
            id="as-title"
            maxLength={200}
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
            min={initial ? undefined : today}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <FieldError errors={errors.due?.map((message) => ({ message }))} />
        </Field>
        <Field>
          <FieldLabel htmlFor="as-max">Max marks</FieldLabel>
          <Input
            id="as-max"
            inputMode="numeric"
            value={maxMarks}
            onChange={(e) =>
              setMaxMarks(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="as-rubric">Rubric</FieldLabel>
          <Select
            value={rubricId}
            items={rubricItems}
            onValueChange={(v) => v && setRubricId(v)}
          >
            <SelectTrigger id="as-rubric" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {rubricItems.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError
            errors={errors.rubricId?.map((message) => ({ message }))}
          />
        </Field>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Accept late work</span>
          <Switch checked={allowLate} onCheckedChange={setAllowLate} />
        </label>
        <Field>
          <FieldLabel htmlFor="as-late">Late penalty (% off)</FieldLabel>
          <Input
            id="as-late"
            inputMode="numeric"
            disabled={!allowLate}
            value={penalty}
            onChange={(e) =>
              setPenalty(e.target.value.replace(/\D/g, "").slice(0, 3))
            }
          />
        </Field>
        <label className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm sm:col-span-2">
          <span>
            <span className="font-medium">Publish now</span>
            <span className="block text-xs text-muted-foreground">
              Off saves a draft students cannot see.
            </span>
          </span>
          <Switch checked={publish} onCheckedChange={setPublish} />
        </label>
      </div>
      <DialogFooter className="sm:items-center">
        {missing && (
          <p role="status" className="text-sm text-muted-foreground sm:me-auto">
            {missing}
          </p>
        )}
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={!!missing || pending} onClick={save}>
          {pending
            ? "Saving…"
            : initial
              ? "Save"
              : publish
                ? "Publish"
                : "Save draft"}
        </Button>
      </DialogFooter>
    </>
  )
}
