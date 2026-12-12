"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pause, Play, Tags } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formatMoney } from "@/lib/format"
import type { TenantStatus } from "@/lib/tenancy"
import {
  changeInstitutePlan,
  setInstituteStatus,
} from "@/server/platform/actions"

type PlanChoice = {
  id: string
  name: string
  pricePerStudent: number
  minimum: number
}

const bill = (p: PlanChoice | undefined, students: number) =>
  p ? Math.max(p.minimum, students * p.pricePerStudent) : 0

/** Header actions on an institute page: change plan, suspend or reactivate. */
export function InstituteActions({
  slug,
  name,
  status,
  planId,
  activeStudents,
  plans,
}: {
  slug: string
  name: string
  status: TenantStatus
  planId: string
  activeStudents: number
  plans: PlanChoice[]
}) {
  const router = useRouter()
  const [pending, startPending] = useTransition()
  const suspended = status === "suspended"

  const toggleStatus = () =>
    startPending(async () => {
      const result = await setInstituteStatus({
        slug,
        status: suspended ? "active" : "suspended",
      })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(suspended ? `${name} reactivated` : `${name} suspended`)
      router.refresh()
    })

  return (
    <>
      <ChangePlanDialog
        slug={slug}
        name={name}
        planId={planId}
        activeStudents={activeStudents}
        plans={plans}
      />
      <ConfirmDialog
        trigger={
          suspended ? (
            <>
              <Play /> Reactivate
            </>
          ) : (
            <>
              <Pause /> Suspend
            </>
          )
        }
        destructive={!suspended}
        pending={pending}
        title={suspended ? `Reactivate ${name}?` : `Suspend ${name}?`}
        description={
          suspended
            ? "Staff, trainers, students and parents can sign in again straight away."
            : "Nobody at this institute can sign in until it is reactivated (people already signed in are signed out on their next page). Their data is kept."
        }
        confirm={suspended ? "Reactivate" : "Suspend institute"}
        onConfirm={toggleStatus}
      />
    </>
  )
}

function ConfirmDialog({
  trigger,
  title,
  description,
  confirm,
  destructive,
  pending,
  onConfirm,
}: {
  trigger: React.ReactNode
  title: string
  description: string
  confirm: string
  destructive?: boolean
  pending: boolean
  onConfirm: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant={destructive ? "destructive" : "outline"} />}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={() => {
              onConfirm()
              setOpen(false)
            }}
          >
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ChangePlanDialog({
  slug,
  name,
  planId,
  activeStudents,
  plans,
}: {
  slug: string
  name: string
  planId: string
  activeStudents: number
  plans: PlanChoice[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [next, setNext] = useState(planId)
  const [saving, startSaving] = useTransition()
  const items = plans.map((p) => ({ value: p.id, label: p.name }))
  const before = bill(
    plans.find((p) => p.id === planId),
    activeStudents,
  )
  const after = bill(
    plans.find((p) => p.id === next),
    activeStudents,
  )

  const save = () =>
    startSaving(async () => {
      const result = await changeInstitutePlan({ slug, planId: next })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success(
        `${name} moved to ${plans.find((p) => p.id === next)?.name}`,
      )
      setOpen(false)
      router.refresh()
    })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Tags /> Change plan
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change plan</DialogTitle>
          <DialogDescription>
            {name} moves to the new plan now. Its modules stay as they are;
            change them on the Modules tab.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="plan-next">Plan</FieldLabel>
          <Select
            value={next}
            items={items}
            onValueChange={(v) => v && setNext(v)}
          >
            <SelectTrigger id="plan-next" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            Plan price for {activeStudents} students: {formatMoney(before)} →{" "}
            <span className="font-medium text-foreground">
              {formatMoney(after)}
            </span>{" "}
            a month.
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={next === planId || saving} onClick={save}>
            {saving ? "Saving…" : "Change plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
