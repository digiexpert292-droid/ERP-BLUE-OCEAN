"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowLeft, ArrowRight, Check, Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { SelectField, TextField } from "@/components/forms/form-fields"
import { InfoList } from "@/components/shared/info-list"
import { Stepper } from "@/components/shared/stepper"
import { TrainerSwitchList } from "@/components/access/access-level"
import { InviteLinkDialog } from "@/components/access/invite-link-dialog"
import { defaultTrainerSwitches, trainerPermissions } from "@/lib/rbac"
import { formatMoney } from "@/lib/format"
import { campusToday } from "@/lib/time"
import { trainerSchema, type TrainerFormValues } from "@/lib/validators/people"
import { cn } from "@/lib/utils"
import { sendInvite } from "@/server/modules/access/actions"
import type { InviteSent } from "@/server/modules/access/invites"
import { createTrainer } from "@/server/modules/trainers/actions"
import type { AssignableBatch } from "@/server/modules/trainers/trainers"

const STEPS = ["Details", "Permissions", "Batches", "Review & invite"]

export function TrainerWizard({
  batches,
  canSetAccess,
}: {
  batches: AssignableBatch[]
  /** Only an admin picks permissions; others add a trainer with the usual ones. */
  canSetAccess: boolean
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [switches, setSwitches] = useState(defaultTrainerSwitches)
  const [batchIds, setBatchIds] = useState<string[]>([])
  // The new trainer's page, opened once the invite link has been seen.
  const [created, setCreated] = useState<string | null>(null)
  const [link, setLink] = useState<InviteSent | null>(null)
  const [sending, setSending] = useState(false)
  const form = useForm<TrainerFormValues>({
    resolver: zodResolver(trainerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      qualification: "",
      subjects: "",
      ratePerHour: "",
      monthlySalary: "",
      city: "Gujranwala",
      joined: campusToday(),
    },
  })
  const { control } = form
  const values = form.getValues()
  const type = useWatch({ control, name: "type" })

  async function next() {
    if (step === 0 && !(await form.trigger())) return
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  async function invite() {
    setSending(true)
    const result = await createTrainer({ ...values, switches, batchIds })
    setSending(false)
    if (!result.ok) {
      // "trainerId" is about a chosen batch, not the details: the toast says it.
      const fields = Object.entries(result.fieldErrors ?? {}).filter(
        ([field]) => field !== "trainerId",
      )
      for (const [field, messages] of fields)
        form.setError(field as keyof TrainerFormValues, {
          message: messages[0],
        })
      // Detail errors (email, phone) are fixed on the first step.
      if (fields.length) setStep(0)
      toast.error(result.error)
      return
    }
    toast.success(`${values.name} added`, {
      description: "They will see only their batches.",
    })

    const page = `/admin/trainers/${result.data.id}`
    // The login invite: shown here so the office can share it while email is off.
    const sent = await sendInvite({ userId: result.data.userId })
    if (!sent.ok) {
      toast.error(sent.error, {
        description: "Send the invite later from User access.",
      })
      openPage(page)
      return
    }
    setCreated(page)
    setLink(sent.data)
  }

  function openPage(page: string) {
    // Pages are kept alive between visits: start the next trainer blank.
    form.reset()
    setStep(0)
    setSwitches(defaultTrainerSwitches)
    setBatchIds([])
    setCreated(null)
    setLink(null)
    router.push(page)
    router.refresh()
  }

  const enabled = trainerPermissions.filter((p) => switches[p.key])

  return (
    <>
      <Stepper steps={STEPS} current={step} />
      <Card className="gap-0 py-0">
        <CardContent className="p-5 sm:p-6">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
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
                description="The invite link is sent here."
              />
              <TextField
                control={control}
                name="phone"
                label="Phone"
                placeholder="+92 300 1234567"
                required
              />
              <SelectField
                control={control}
                name="type"
                label="Contract"
                required
                options={[
                  { value: "Full-time", label: "Full-time (monthly salary)" },
                  { value: "Visiting", label: "Visiting (paid per hour)" },
                ]}
              />
              <TextField
                control={control}
                name="qualification"
                label="Highest qualification"
                required
                placeholder="MS Computer Science"
              />
              <TextField
                control={control}
                name="subjects"
                label="Subjects"
                required
                placeholder="Programming, Databases"
                description="Separate with commas."
              />
              <TextField
                control={control}
                name="ratePerHour"
                label="Rate per hour (PKR)"
                required
                inputMode="numeric"
                placeholder="2500"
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
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                {canSetAccess
                  ? "Tick exactly what this trainer may do. Every permission applies only to their own batches."
                  : "The trainer starts with these permissions. Only a Super Admin or Admin can change them."}
              </p>
              <TrainerSwitchList
                values={switches}
                disabled={!canSetAccess}
                onChange={(k, v) => setSwitches((s) => ({ ...s, [k]: v }))}
              />
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                Assign one or more batches. You can add the trainer as a
                co-trainer on a batch that already has one.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {batches.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No open batches yet. Batches can be assigned later.
                  </p>
                )}
                {batches.map((b) => {
                  const checked = batchIds.includes(b.id)
                  return (
                    <label
                      key={b.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-accent/50",
                        checked &&
                          "border-primary bg-wave-50 dark:bg-wave-400/10",
                      )}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) =>
                          setBatchIds((ids) =>
                            c ? [...ids, b.id] : ids.filter((x) => x !== b.id),
                          )
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p className="font-medium">{b.code}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.detail}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {b.trainers
                            ? `${b.trainers} trainer already · join as co-trainer`
                            : "No trainer yet"}
                        </p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6">
              <InfoList
                columns={3}
                items={[
                  { label: "Name", value: values.name },
                  { label: "Email", value: values.email },
                  { label: "Phone", value: values.phone },
                  { label: "Contract", value: values.type },
                  ...(values.type === "Full-time"
                    ? [
                        {
                          label: "Monthly salary",
                          value: formatMoney(Number(values.monthlySalary)),
                        },
                      ]
                    : []),
                  {
                    label: "Rate",
                    value: values.ratePerHour
                      ? `${formatMoney(Number(values.ratePerHour))} / hour`
                      : "",
                  },
                  { label: "Subjects", value: values.subjects },
                ]}
              />
              <div>
                <p className="text-sm font-medium">
                  Permissions ({enabled.length} of {trainerPermissions.length}{" "}
                  on)
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {enabled.map((p) => (
                    <li
                      key={p.key}
                      className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success"
                    >
                      <Check className="size-3" /> {p.label}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-sm font-medium">Batches</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {batchIds.length
                    ? batchIds
                        .map((id) => batches.find((b) => b.id === id)?.code)
                        .join(", ")
                    : "None yet — the trainer will see an empty timetable."}
                </p>
              </div>
              <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
                The trainer gets a login invite, sets a password and sees only
                these batches.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-4 flex justify-between gap-2">
        {step === 0 ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/trainers" />}
          >
            Cancel
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft /> Back
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button onClick={next}>
            Next <ArrowRight />
          </Button>
        ) : (
          <Button onClick={invite} disabled={sending}>
            {sending ? <Loader2 className="animate-spin" /> : <Send />} Send
            invite
          </Button>
        )}
      </div>
      <InviteLinkDialog
        invite={link}
        onClose={() => {
          setLink(null)
          if (created) openPage(created)
        }}
      />
    </>
  )
}
