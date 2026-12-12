"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Users } from "lucide-react"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EmptyState } from "@/components/shared/empty-state"
import { SaveBar } from "@/components/settings/settings-forms"
import {
  siblingDiscounts,
  type SiblingPolicy as Policy,
} from "@/lib/fees-rules"
import { saveSiblingPolicy } from "@/server/modules/fees/actions"
import type { Family } from "@/server/modules/fees/scholarships"

const percent = (v: string) => Math.min(100, Number(v.replace(/\D/g, "")))

/** Sibling discount policy, with what each family's children get under it. */
export function SiblingPolicy({
  initial,
  families,
  canEdit,
}: {
  initial: Policy
  families: Family[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [policy, setPolicy] = useState(initial)
  const [saving, startSaving] = useTransition()

  const save = () =>
    startSaving(async () => {
      const result = await saveSiblingPolicy(policy)
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success("Sibling policy saved", {
        description:
          "It applies to new enrolments; existing invoices stay as they are.",
      })
      router.refresh()
    })

  return (
    <div className="grid gap-4">
      <Card className="gap-3 p-4">
        <p className="text-sm text-muted-foreground">
          The child admitted first pays the full fee. Brothers and sisters
          (children sharing a guardian) get this discount on their fee when they
          enrol.
        </p>
        <div className="flex flex-wrap gap-6">
          {(
            [
              ["second", "2nd child"],
              ["thirdPlus", "3rd child and more"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="grid gap-1.5">
              <Label htmlFor={`sib-${key}`}>{label}</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  id={`sib-${key}`}
                  inputMode="numeric"
                  className="w-20 text-end tabular-nums"
                  value={String(policy[key])}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setPolicy({ ...policy, [key]: percent(e.target.value) })
                  }
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
      {families.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {families.map((f) => {
            const off = siblingDiscounts(f.children, policy)
            return (
              <Card key={f.guardianId} className="gap-2 p-4 text-sm">
                <p className="font-medium">{f.guardian}</p>
                <ul className="grid gap-1">
                  {f.children.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span>
                        {c.name}{" "}
                        <span className="text-xs text-muted-foreground">
                          · {c.studentNo}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        {off[c.id] ? `${off[c.id]}% off` : "Full fee"}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="No families with two children studying"
          description="Brothers and sisters show here once two children sharing a guardian are enrolled."
        />
      )}
      {canEdit && (
        <SaveBar label="Save sibling policy" onSave={save} pending={saving} />
      )}
    </div>
  )
}
