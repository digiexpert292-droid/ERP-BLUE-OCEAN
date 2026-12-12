"use client"

import { Plus, UserPlus } from "lucide-react"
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
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { createBatch, createIntake } from "@/server/modules/academics/actions"
import { assignTrainer } from "@/server/modules/trainers/actions"

type Item = { value: string; label: string }
type SaveDialog = ReturnType<typeof useSaveDialog>

/** A labelled select bound to one value of a save dialog. */
function ChoiceField({
  d,
  name,
  id,
  label,
  items,
  placeholder,
}: {
  d: SaveDialog
  name: string
  id: string
  label: string
  items: Item[]
  placeholder?: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={d.values[name]}
        items={items}
        onValueChange={(v) =>
          v != null && d.setValues({ ...d.values, [name]: v })
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {d.error(name)}
    </Field>
  )
}

function DateFields({ d, prefix }: { d: SaveDialog; prefix: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${prefix}-start`}>Starts on</FieldLabel>
        <Input id={`${prefix}-start`} type="date" {...d.field("start")} />
        {d.error("start")}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${prefix}-end`}>Ends on</FieldLabel>
        <Input id={`${prefix}-end`} type="date" {...d.field("end")} />
        {d.error("end")}
      </Field>
    </div>
  )
}

function SaveFooter({ d, label }: { d: SaveDialog; label: string }) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={() => d.setOpen(false)}>
        Cancel
      </Button>
      <Button disabled={d.saving} onClick={d.submit}>
        {d.saving ? "Saving…" : label}
      </Button>
    </DialogFooter>
  )
}

const admissionItems = [
  { value: "yes", label: "Open — taking applications" },
  { value: "no", label: "Closed" },
]

export function AddIntakeButton() {
  const d = useSaveDialog(
    ({ isOpen, ...v }) => createIntake({ ...v, isOpen: isOpen === "yes" }),
    { name: "", start: "", end: "", isOpen: "yes" },
    "Intake added",
  )
  return (
    <>
      <Button variant="outline" onClick={() => d.setOpen(true)}>
        <Plus /> Add intake
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add intake</DialogTitle>
            <DialogDescription>
              An admission round, e.g. Spring 2027. Batches start within it.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="i-name">Name</FieldLabel>
            <Input id="i-name" placeholder="Spring 2027" {...d.field("name")} />
            {d.error("name")}
          </Field>
          <DateFields d={d} prefix="i" />
          <ChoiceField
            d={d}
            name="isOpen"
            id="i-open"
            label="Admissions"
            items={admissionItems}
          />
          <SaveFooter d={d} label="Add intake" />
        </DialogContent>
      </Dialog>
    </>
  )
}

const NO_ROOM = "none"

const modeItems = ["Full-time", "Part-time", "Blended"].map((m) => ({
  value: m,
  label: m,
}))

export function CreateBatchButton({
  courses,
  intakes,
  rooms,
}: {
  courses: Item[]
  intakes: Item[]
  rooms: Item[]
}) {
  const d = useSaveDialog(
    ({ roomId, ...v }) =>
      createBatch({ ...v, roomId: roomId === NO_ROOM ? "" : roomId }),
    {
      code: "",
      courseId: "",
      intakeId: "",
      roomId: NO_ROOM,
      mode: "Full-time",
      capacity: "",
      start: "",
      end: "",
    },
    "Batch created",
  )
  const missing = !courses.length
    ? "Add a course first"
    : !intakes.length
      ? "Add an intake first"
      : undefined

  return (
    <>
      <Button
        disabled={!!missing}
        title={missing}
        onClick={() => d.setOpen(true)}
      >
        <Plus /> Create batch
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create batch</DialogTitle>
            <DialogDescription>
              One class group of a course. Trainers and students are added to it
              afterwards.
            </DialogDescription>
          </DialogHeader>
          <ChoiceField
            d={d}
            name="courseId"
            id="b-course"
            label="Course"
            items={courses}
            placeholder="Choose a course"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="b-code">Batch code</FieldLabel>
              <Input
                id="b-code"
                placeholder="HNC Computing C1"
                {...d.field("code")}
              />
              {d.error("code")}
            </Field>
            <ChoiceField
              d={d}
              name="intakeId"
              id="b-intake"
              label="Intake"
              items={intakes}
              placeholder="Choose an intake"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_100px]">
            <ChoiceField
              d={d}
              name="roomId"
              id="b-room"
              label="Room"
              items={[{ value: NO_ROOM, label: "No room yet" }, ...rooms]}
            />
            <ChoiceField
              d={d}
              name="mode"
              id="b-mode"
              label="Mode"
              items={modeItems}
            />
            <Field>
              <FieldLabel htmlFor="b-cap">Seats</FieldLabel>
              <Input id="b-cap" inputMode="numeric" {...d.field("capacity")} />
              {d.error("capacity")}
            </Field>
          </div>
          <DateFields d={d} prefix="b" />
          <SaveFooter d={d} label="Create batch" />
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Batch › Trainers: add a main trainer or a co-trainer. */
export function AssignTrainerButton({
  batchId,
  trainers,
}: {
  batchId: string
  trainers: Item[]
}) {
  const d = useSaveDialog(
    (v) => assignTrainer({ ...v, batchId }),
    { trainerId: "" },
    "Trainer assigned",
  )
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={!trainers.length}
        title={trainers.length ? undefined : "Add a trainer first"}
        onClick={() => d.setOpen(true)}
      >
        <UserPlus /> Assign trainer
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign trainer</DialogTitle>
            <DialogDescription>
              The first trainer is the main trainer; others join as co-trainers.
            </DialogDescription>
          </DialogHeader>
          <ChoiceField
            d={d}
            name="trainerId"
            id="a-trainer"
            label="Trainer"
            items={trainers}
            placeholder="Choose a trainer"
          />
          <SaveFooter d={d} label="Assign trainer" />
        </DialogContent>
      </Dialog>
    </>
  )
}
