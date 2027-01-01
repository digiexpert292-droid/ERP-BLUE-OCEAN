"use client"

import Link from "next/link"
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
 * Enrolments with no invoice (e.g. enrolled before the course had a fee
 * plan), each with a way to add it. `showStudent` names the student, for
 * lists across students.
 */
export function MissingInvoices({
  enrolments,
  showStudent = false,
}: {
  enrolments: UninvoicedEnrolment[]
  showStudent?: boolean
}) {
  if (!enrolments.length) return null
  return (
    <div className="grid gap-3">
      {enrolments.map((e) => (
        <MissingInvoice key={e.id} enrolment={e} showStudent={showStudent} />
      ))}
    </div>
  )
}

function MissingInvoice({
  enrolment,
  showStudent,
}: {
  enrolment: UninvoicedEnrolment
  showStudent: boolean
}) {
  const { student } = enrolment
  const hasPlan = enrolment.plans.length > 0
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
          {showStudent ? (
            <>
              <Link
                href={`/admin/students/${student.id}`}
                className="hover:text-ocean-500 dark:hover:text-wave-400"
              >
                {student.name}
              </Link>{" "}
              · {student.studentNo} · {enrolment.batch}
            </>
          ) : (
            `${enrolment.batch} has no fee invoice`
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {hasPlan
            ? `${enrolment.course} has a fee plan. Create the invoice and its instalments from it.`
            : `${enrolment.course} has no active fee plan yet. Add one first.`}
        </p>
      </div>
      {hasPlan ? (
        <Button size="sm" onClick={() => d.setOpen(true)}>
          <FilePlus2 /> Create invoice
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={<Link href="/admin/finance/fee-plans" />}
        >
          Fee plans
        </Button>
      )}
      <Dialog open={d.open} onOpenChange={d.setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create invoice</DialogTitle>
            <DialogDescription>
              For {student.name} · {enrolment.batch} · {enrolment.course}.
              Instalments follow the plan&apos;s schedule, counted from the
              batch start or today.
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
