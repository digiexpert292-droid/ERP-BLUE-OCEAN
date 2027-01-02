"use client"

import { Pencil, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import { DeleteButton } from "@/components/shared/delete-button"
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import {
  createCourse,
  createProgramme,
  deleteCourse,
  deleteProgramme,
  updateCourse,
  updateProgramme,
} from "@/server/modules/academics/actions"

type SaveDialog = ReturnType<typeof useSaveDialog>

const emptyProgramme = {
  level: "",
  name: "",
  short: "",
  equivalent: "",
  durationMonths: "",
  progression: "",
}

function ProgrammeDialog({ d, editing }: { d: SaveDialog; editing: boolean }) {
  const action = editing ? "Save changes" : "Add programme"
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit programme" : "Add programme"}
          </DialogTitle>
          <DialogDescription>
            A qualification level, e.g. BTEC Level 4 HNC. Courses are added
            under it.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[100px_1fr]">
          <Field>
            <FieldLabel htmlFor="p-level">Level</FieldLabel>
            <Input
              id="p-level"
              inputMode="numeric"
              placeholder="4"
              {...d.field("level")}
            />
            {d.error("level")}
          </Field>
          <Field>
            <FieldLabel htmlFor="p-name">Name</FieldLabel>
            <Input id="p-name" {...d.field("name")} />
            {d.error("name")}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="p-short">Short name</FieldLabel>
            <Input id="p-short" placeholder="HNC" {...d.field("short")} />
            {d.error("short")}
          </Field>
          <Field>
            <FieldLabel htmlFor="p-duration">Duration (months)</FieldLabel>
            <Input
              id="p-duration"
              inputMode="numeric"
              placeholder="12"
              {...d.field("durationMonths")}
            />
            {d.error("durationMonths")}
          </Field>
          <Field>
            <FieldLabel htmlFor="p-eq">Equivalent to</FieldLabel>
            <Input id="p-eq" {...d.field("equivalent")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="p-prog">Progression</FieldLabel>
            <Input id="p-prog" {...d.field("progression")} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => d.setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={d.saving} onClick={d.submit}>
            {d.saving ? "Saving…" : action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AddProgrammeButton() {
  const d = useSaveDialog(createProgramme, emptyProgramme, "Programme added")
  return (
    <>
      <Button variant="outline" onClick={() => d.setOpen(true)}>
        <Plus /> Add programme
      </Button>
      <ProgrammeDialog d={d} editing={false} />
    </>
  )
}

export type ProgrammeRecord = {
  id: string
  level: number
  name: string
  short: string
  equivalent: string
  durationMonths: number | null
  progression: string
}

/** Edit and Delete for one programme card. */
export function ProgrammeActions({
  programme: p,
}: {
  programme: ProgrammeRecord
}) {
  const d = useSaveDialog(updateProgramme, emptyProgramme, "Programme updated")
  return (
    <div className="relative mt-3 flex gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          d.openWith({
            id: p.id,
            level: String(p.level),
            name: p.name,
            short: p.short,
            equivalent: p.equivalent,
            durationMonths: p.durationMonths ? String(p.durationMonths) : "",
            progression: p.progression,
          })
        }
      >
        <Pencil /> Edit
      </Button>
      <DeleteButton
        size="sm"
        what="programme"
        name={p.name}
        remove={() => deleteProgramme({ id: p.id })}
      />
      <ProgrammeDialog d={d} editing />
    </div>
  )
}

const statusItems = [
  { value: "Active", label: "Active" },
  { value: "Draft", label: "Draft" },
]

const statusChoices = (editing: boolean) =>
  editing
    ? [...statusItems, { value: "Archived", label: "Archived" }]
    : statusItems

const emptyCourse = {
  code: "",
  name: "",
  programmeId: "",
  pathway: "",
  credits: "",
  units: "",
  status: "Active",
}

type ProgrammeChoice = { id: string; short: string; name: string }

function CourseDialog({
  d,
  programmes,
  editing,
}: {
  d: SaveDialog
  programmes: ProgrammeChoice[]
  editing: boolean
}) {
  const programmeItems = programmes.map((p) => ({
    value: p.id,
    label: `${p.short} · ${p.name}`,
  }))
  const statusItems = statusChoices(editing)
  return (
    <Dialog open={d.open} onOpenChange={d.setOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit course" : "Add course"}</DialogTitle>
          <DialogDescription>
            Batches, lessons and fee plans are added to the course later.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="c-programme">Programme</FieldLabel>
          <Select
            value={d.values.programmeId}
            items={programmeItems}
            onValueChange={(v) =>
              v && d.setValues({ ...d.values, programmeId: v })
            }
          >
            <SelectTrigger id="c-programme" className="w-full">
              <SelectValue placeholder="Choose a programme" />
            </SelectTrigger>
            <SelectContent>
              {programmeItems.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {d.error("programmeId")}
        </Field>
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <Field>
            <FieldLabel htmlFor="c-code">Code</FieldLabel>
            <Input id="c-code" placeholder="HNC-BM" {...d.field("code")} />
            {d.error("code")}
          </Field>
          <Field>
            <FieldLabel htmlFor="c-name">Course name</FieldLabel>
            <Input id="c-name" {...d.field("name")} />
            {d.error("name")}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_100px_120px]">
          <Field>
            <FieldLabel htmlFor="c-pathway">Pathway</FieldLabel>
            <Input
              id="c-pathway"
              placeholder="Business Management"
              {...d.field("pathway")}
            />
            {d.error("pathway")}
          </Field>
          <Field>
            <FieldLabel htmlFor="c-credits">Credits</FieldLabel>
            <Input id="c-credits" inputMode="numeric" {...d.field("credits")} />
            {d.error("credits")}
          </Field>
          <Field>
            <FieldLabel htmlFor="c-status">Status</FieldLabel>
            <Select
              value={d.values.status}
              items={statusItems}
              onValueChange={(v) =>
                v && d.setValues({ ...d.values, status: v })
              }
            >
              <SelectTrigger id="c-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusItems.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="c-units">Units</FieldLabel>
          <Textarea id="c-units" rows={4} {...d.field("units")} />
          {editing && (
            <FieldDescription>
              Change a unit&apos;s name on its own line and its lessons, work
              and marks move with it.
            </FieldDescription>
          )}
          <FieldDescription>
            One unit title per line, in teaching order.
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => d.setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={d.saving} onClick={d.submit}>
            {d.saving ? "Saving…" : editing ? "Save changes" : "Add course"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AddCourseButton({
  programmes,
}: {
  programmes: ProgrammeChoice[]
}) {
  const d = useSaveDialog(createCourse, emptyCourse, "Course added")
  const noProgrammes = programmes.length === 0
  return (
    <>
      <Button
        disabled={noProgrammes}
        title={noProgrammes ? "Add a programme first" : undefined}
        onClick={() => d.setOpen(true)}
      >
        <Plus /> Add course
      </Button>
      <CourseDialog d={d} programmes={programmes} editing={false} />
    </>
  )
}

export type CourseRecord = {
  id: string
  code: string
  name: string
  programmeId: string
  pathway: string
  credits: number
  units: string[]
  status: string
}

/** Edit and Delete on the course page. */
export function CourseActions({
  course: c,
  programmes,
}: {
  course: CourseRecord
  programmes: ProgrammeChoice[]
}) {
  const d = useSaveDialog(updateCourse, emptyCourse, "Course updated")
  return (
    <>
      <Button
        variant="outline"
        onClick={() =>
          d.openWith({
            id: c.id,
            code: c.code,
            name: c.name,
            programmeId: c.programmeId,
            pathway: c.pathway,
            credits: String(c.credits),
            units: c.units.join("\n"),
            status: c.status,
          })
        }
      >
        <Pencil /> Edit
      </Button>
      <DeleteButton
        what="course"
        name={`${c.code} ${c.name}`}
        remove={() => deleteCourse({ id: c.id })}
        after="/admin/courses"
      />
      <CourseDialog d={d} programmes={programmes} editing />
    </>
  )
}
