"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Pencil, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SelectField, TextField } from "@/components/forms/form-fields"
import { StatusBadge } from "@/components/shared/status-badge"
import { LeftOnField } from "@/components/people/staff-forms"
import { campusToday } from "@/lib/time"
import { leftOn, salaryRule, trainerFields } from "@/lib/validators/people"
import {
  assignTrainer,
  unassignTrainer,
  updateTrainer,
} from "@/server/modules/trainers/actions"
import type {
  AssignableBatch,
  TrainerProfile,
} from "@/server/modules/trainers/trainers"

const editSchema = trainerFields
  .extend({
    id: z.string(),
    status: z.enum(["Active", "On leave", "Inactive"]),
    leftOn,
  })
  .refine(...salaryRule)
type EditValues = z.infer<typeof editSchema>

const options = (values: string[]) =>
  values.map((v) => ({ value: v, label: v }))

export function EditTrainerButton({
  trainer,
  hasContract,
}: {
  trainer: EditValues
  /** Payroll uses the contract, not the pay on this form. */
  hasContract: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: trainer,
  })
  const { control } = form
  const type = useWatch({ control, name: "type" })
  const status = useWatch({ control, name: "status" })

  async function onSubmit(values: EditValues) {
    const result = await updateTrainer(values)
    if (!result.ok) {
      for (const [field, messages] of Object.entries(result.fieldErrors ?? {}))
        form.setError(field as keyof EditValues, { message: messages[0] })
      toast.error(result.error)
      return
    }
    toast.success("Trainer updated")
    setOpen(false)
    router.refresh()
  }

  return (
    <>
      <Button
        onClick={() => {
          form.reset(trainer)
          setOpen(true)
        }}
      >
        <Pencil /> Edit trainer
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit trainer</DialogTitle>
            <DialogDescription>
              Their login follows these details; an inactive trainer cannot sign
              in.
            </DialogDescription>
          </DialogHeader>
          <form
            id="edit-trainer"
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
          >
            <TextField
              control={control}
              name="name"
              label="Full name"
              required
            />
            <TextField
              control={control}
              name="email"
              label="Email"
              type="email"
              required
            />
            <TextField control={control} name="phone" label="Phone" required />
            <SelectField
              control={control}
              name="type"
              label="Contract"
              required
              options={options(["Full-time", "Visiting"])}
            />
            <TextField
              control={control}
              name="qualification"
              label="Highest qualification"
              required
            />
            <TextField
              control={control}
              name="subjects"
              label="Subjects"
              required
            />
            <TextField
              control={control}
              name="ratePerHour"
              label="Rate per hour (PKR)"
              inputMode="numeric"
              required
            />
            {type === "Full-time" && (
              <TextField
                control={control}
                name="monthlySalary"
                label="Monthly salary (PKR)"
                required
                inputMode="numeric"
                description="Hours above the monthly teaching load are paid at the hourly rate."
              />
            )}
            <TextField control={control} name="city" label="City" required />
            <TextField
              control={control}
              name="joined"
              label="Joined on"
              type="date"
              required
              description="A monthly salary is paid from this day."
            />
            <SelectField
              control={control}
              name="status"
              label="Status"
              required
              options={options(["Active", "On leave", "Inactive"])}
              onValueChange={(v) =>
                v === "Inactive" &&
                !form.getValues("leftOn") &&
                form.setValue("leftOn", campusToday())
              }
            />
            {status === "Inactive" && <LeftOnField control={control} />}
            {hasContract && (
              <p className="text-sm text-muted-foreground sm:col-span-2">
                Payroll uses the contract for this trainer, not the rate and
                salary here. Change pay under HR › Contracts.
              </p>
            )}
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-trainer"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting && (
                <Loader2 className="animate-spin" />
              )}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Trainer › Batches: one card per batch, with Remove from batch. */
/** Trainer › Batches: put the trainer on a batch that has not finished. */
function AssignBatchButton({
  trainerId,
  choices,
}: {
  trainerId: string
  choices: AssignableBatch[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [batchId, setBatchId] = useState("")
  const [saving, startSaving] = useTransition()
  const items = choices.map((b) => ({
    value: b.id,
    label: `${b.code} · ${b.detail}`,
  }))

  const save = () =>
    startSaving(async () => {
      const result = await assignTrainer({ batchId, trainerId })
      if (!result.ok) return void toast.error(result.error)
      toast.success("Batch assigned")
      setOpen(false)
      setBatchId("")
      router.refresh()
    })

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={!choices.length}
        title={choices.length ? undefined : "No open batch left to assign"}
        onClick={() => setOpen(true)}
      >
        <Plus /> Assign batch
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign batch</DialogTitle>
            <DialogDescription>
              A batch with no trainer gets this one as its main trainer;
              otherwise they join as a co-trainer.
            </DialogDescription>
          </DialogHeader>
          <Select
            value={batchId}
            items={items}
            onValueChange={(v) => setBatchId(v ?? "")}
          >
            <SelectTrigger aria-label="Batch" className="w-full">
              <SelectValue placeholder="Choose a batch" />
            </SelectTrigger>
            <SelectContent>
              {items.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!batchId || saving} onClick={save}>
              {saving && <Loader2 className="animate-spin" />} Assign batch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function TrainerBatches({
  trainerId,
  batches,
  assignable = [],
  canEdit = false,
}: {
  trainerId: string
  batches: TrainerProfile["batches"]
  /** Open batches this trainer does not teach yet. */
  assignable?: AssignableBatch[]
  canEdit?: boolean
}) {
  const router = useRouter()
  const [busy, startBusy] = useTransition()
  const assign = canEdit && (
    <div className="mb-4 flex justify-end">
      <AssignBatchButton trainerId={trainerId} choices={assignable} />
    </div>
  )

  const remove = (batchId: string, code: string) =>
    startBusy(async () => {
      const result = await unassignTrainer({ batchId, trainerId })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(`Removed from ${code}`)
      router.refresh()
    })

  if (!batches.length)
    return (
      <>
        {assign}
        <p className="text-sm text-muted-foreground">
          No batches assigned yet.
          {canEdit ? " Use Assign batch to give them one." : ""}
        </p>
      </>
    )

  return (
    <>
      {assign}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {batches.map((b) => (
          <Card key={b.id} className="h-full gap-2 p-5">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/admin/batches/${b.id}`}
                className="font-semibold hover:text-ocean-500"
              >
                {b.code}
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove from ${b.code}`}
                disabled={busy}
                onClick={() => remove(b.id, b.code)}
              >
                <X />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">{b.course}</p>
            <p className="text-xs text-muted-foreground">
              {b.intake} · {b.mode} · {b.students} students
            </p>
            <div className="mt-1 flex gap-1">
              <StatusBadge
                status={b.isMain ? "Main trainer" : "Co-trainer"}
                tone={b.isMain ? "info" : "neutral"}
                className="w-fit"
              />
              {b.coTrained && (
                <StatusBadge
                  status="Co-trained"
                  tone="info"
                  className="w-fit"
                />
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  )
}
