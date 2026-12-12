"use client"

import { FilePlus2 } from "lucide-react"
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
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useSaveDialog } from "@/components/shared/use-save-dialog"
import { addEnrolmentInvoice } from "@/server/modules/enrolments/actions"
import type { UninvoicedEnrolment } from "@/server/modules/enrolments/enrolments"

/**
 * Enrolments with no invoice although their course now has a fee plan
 * (e.g. enrolled before the plan was set up), each with a way to add it.
 */
export function MissingInvoices({
  enrolments,
}: {
  enrolments: UninvoicedEnrolment[]
}) {
  if (!enrolments.length) return null
  return (
    <div className="grid gap-3">
      {enrolments.map((e) => (
        <MissingInvoice key={e.id} enrolment={e} />
      ))}
    </div>
  )
}

function MissingInvoice({ enrolment }: { enrolment: UninvoicedEnrolment }) {
  const onlyPlan = enrolment.plans.length === 1 ? enrolment.plans[0]!.value : ""
  const d = useSaveDialog(
    (v) => addEnrolmentInvoice({ enrolmentId: enrolment.id, ...v }),
    { feePlanId: onlyPlan },
    "Invoice created",
  )
  return (
    <Card className="flex flex-row flex-wrap items-center justify-between gap-3 border-warning/40 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {enrolment.batch} has no fee invoice
        </p>
        <p className="text-xs text-muted-foreground">
          {enrolment.course} now has a fee plan. Create the invoice and its
          instalments from it.
        </p>
      </div>
      <Button size="sm" onClick={() => d.setOpen(true)}>
        <FilePlus2 /> Create invoice
      </Button>
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create invoice</DialogTitle>
            <DialogDescription>
              For {enrolment.batch} · {enrolment.course}. Instalments follow the
              plan&apos;s schedule, counted from the batch start or today.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor={`mi-plan-${enrolment.id}`}>
              Fee plan
            </FieldLabel>
            <Select
              value={d.values.feePlanId}
              items={enrolment.plans}
              onValueChange={(v) => v != null && d.setValues({ feePlanId: v })}
            >
              <SelectTrigger id={`mi-plan-${enrolment.id}`} className="w-full">
                <SelectValue placeholder="Select a fee plan" />
              </SelectTrigger>
              <SelectContent>
                {enrolment.plans.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {d.error("feePlanId")}
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => d.setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={d.saving} onClick={d.submit}>
              {d.saving ? "Saving…" : "Create invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
