"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ExternalLink, Pause, Play, Tags } from "lucide-react"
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
import { plans, type PlanId } from "@/lib/modules"
import { monthlyBill } from "@/lib/platform-rules"
import { formatMoney } from "@/lib/format"
import type { TenantStatus } from "@/lib/tenancy"

/** Header actions on an institute page: sign in as its admin, change plan, suspend. */
export function InstituteActions({
  name,
  subdomain,
  status,
  planId,
  activeStudents,
}: {
  name: string
  subdomain: string
  status: TenantStatus
  planId: PlanId
  activeStudents: number
}) {
  const [current, setCurrent] = useState(status)
  const suspended = current === "suspended"

  function openAsAdmin() {
    const { protocol, host } = window.location
    window.open(
      `${protocol}//${subdomain}.${host}/login?next=/admin`,
      "_blank",
      "noopener",
    )
    toast.info(`Opened ${name} in a new tab`, {
      description: "Real sign-in-as comes with the backend.",
    })
  }

  return (
    <>
      <Button variant="outline" onClick={openAsAdmin}>
        <ExternalLink /> Open as admin
      </Button>
      <ChangePlanDialog
        name={name}
        planId={planId}
        activeStudents={activeStudents}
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
        title={suspended ? `Reactivate ${name}?` : `Suspend ${name}?`}
        description={
          suspended
            ? "Staff and students can sign in again straight away."
            : "Nobody at this institute can sign in until it is reactivated. Their data is kept."
        }
        confirm={suspended ? "Reactivate" : "Suspend institute"}
        onConfirm={() => {
          setCurrent(suspended ? "active" : "suspended")
          toast.success(
            suspended ? `${name} reactivated` : `${name} suspended`,
            { description: "Saved in the audit log. (Demo)" },
          )
        }}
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
  onConfirm,
}: {
  trigger: React.ReactNode
  title: string
  description: string
  confirm: string
  destructive?: boolean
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
  name,
  planId,
  activeStudents,
}: {
  name: string
  planId: PlanId
  activeStudents: number
}) {
  const [open, setOpen] = useState(false)
  const [next, setNext] = useState<PlanId>(planId)
  const items = plans.map((p) => ({ value: p.id, label: p.name }))
  const before = monthlyBill(planId, activeStudents)
  const after = monthlyBill(next, activeStudents)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Tags /> Change plan
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change plan</DialogTitle>
          <DialogDescription>
            {name} moves to the new plan from the next invoice. Modules of the
            new plan switch on; add-ons stay as they are.
          </DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="plan-next">Plan</FieldLabel>
          <Select
            value={next}
            items={items}
            onValueChange={(v) => v && setNext(v as PlanId)}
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
            Monthly bill for {activeStudents} students: {formatMoney(before)} →{" "}
            <span className="font-medium text-foreground">
              {formatMoney(after)}
            </span>
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={next === planId}
            onClick={() => {
              toast.success(
                `${name} moves to ${plans.find((p) => p.id === next)!.name}`,
                { description: "From the next invoice. (Demo)" },
              )
              setOpen(false)
            }}
          >
            Change plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
