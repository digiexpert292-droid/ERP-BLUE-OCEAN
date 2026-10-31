"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { moduleDefs, plans, type ModuleId, type PlanId } from "@/lib/modules"
import { toggleModule } from "@/lib/platform-rules"
import { formatMoney } from "@/lib/format"

type Plan = (typeof plans)[number]
export type PlanUsage = Record<PlanId, { institutes: number; mrr: number }>

/** One card per plan with its price, who is on it, and an edit dialog. */
export function PlansEditor({ usage }: { usage: PlanUsage }) {
  const [list, setList] = useState<Plan[]>(plans)
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {list.map((p) => (
        <Card key={p.id} className="gap-0 p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-lg font-bold tracking-wide">
              {p.name}
            </p>
            <EditPlanDialog
              plan={p}
              onSave={(next) =>
                setList((all) => all.map((x) => (x.id === next.id ? next : x)))
              }
            />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatMoney(p.pricePerStudent)}
          </p>
          <p className="text-xs text-muted-foreground">Per active student</p>
          <CardContent className="mt-4 grid gap-1.5 px-0 text-sm">
            <Row label="Minimum / month" value={formatMoney(p.minimum)} />
            <Row label="Modules" value={String(p.modules.length)} />
            <Row label="Institutes" value={String(usage[p.id].institutes)} />
            <Row label="MRR" value={formatMoney(usage[p.id].mrr)} />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  )
}

function EditPlanDialog({
  plan,
  onSave,
}: {
  plan: Plan
  onSave: (plan: Plan) => void
}) {
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState(String(plan.pricePerStudent))
  const [minimum, setMinimum] = useState(String(plan.minimum))
  const [modules, setModules] = useState<ModuleId[]>(plan.modules)
  const valid = Number(price) > 0 && Number(minimum) >= 0

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) {
          setPrice(String(plan.pricePerStudent))
          setMinimum(String(plan.minimum))
          setModules(plan.modules)
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${plan.name}`}
          />
        }
      >
        <Pencil />
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit {plan.name}</DialogTitle>
          <DialogDescription>
            New prices apply from each institute&apos;s next invoice. Module
            changes apply straight away.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`pp-${plan.id}`}>
              Price per student (PKR)
            </FieldLabel>
            <Input
              id={`pp-${plan.id}`}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`pm-${plan.id}`}>
              Minimum per month (PKR)
            </FieldLabel>
            <Input
              id={`pm-${plan.id}`}
              inputMode="numeric"
              value={minimum}
              onChange={(e) => setMinimum(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
        </div>
        <div className="grid max-h-64 gap-x-6 gap-y-2 overflow-y-auto sm:grid-cols-2">
          {moduleDefs
            .filter((m) => m.status !== "planned")
            .map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={modules.includes(m.id)}
                  disabled={m.id === "core"}
                  onCheckedChange={(v) =>
                    setModules((list) => toggleModule(list, m.id, v === true))
                  }
                />
                {m.name}
              </label>
            ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              onSave({
                ...plan,
                pricePerStudent: Number(price),
                minimum: Number(minimum),
                modules,
              })
              toast.success(`${plan.name} plan saved`, {
                description: "Applies when the backend is connected. (Demo)",
              })
              setOpen(false)
            }}
          >
            Save plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
