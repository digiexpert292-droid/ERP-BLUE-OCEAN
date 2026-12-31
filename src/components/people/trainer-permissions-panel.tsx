"use client"

import { useState, useTransition } from "react"
import { Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { TrainerSwitchList } from "@/components/access/access-level"
import { type TrainerPermissionKey } from "@/lib/rbac"
import { setTrainerSwitches } from "@/server/modules/trainers/actions"

export function TrainerPermissionsPanel({
  trainerId,
  name,
  initial,
  canEdit,
}: {
  trainerId: string
  name: string
  initial: Record<TrainerPermissionKey, boolean>
  /** Only an admin changes permissions; others just see them. */
  canEdit: boolean
}) {
  const [values, setValues] = useState(initial)
  const [dirty, setDirty] = useState(false)
  const [saving, startSaving] = useTransition()

  const save = () =>
    startSaving(async () => {
      const result = await setTrainerSwitches({ trainerId, switches: values })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setDirty(false)
      toast.success(`Permissions updated for ${name}`)
    })

  return (
    <div className="grid gap-3">
      {!canEdit && (
        <p className="text-sm text-muted-foreground">
          Only a Super Admin or Admin can change these.
        </p>
      )}
      <TrainerSwitchList
        values={values}
        disabled={!canEdit}
        onChange={(k, v) => {
          setValues((s) => ({ ...s, [k]: v }))
          setDirty(true)
        }}
      />
      {canEdit && (
        <Button
          className="justify-self-end"
          disabled={!dirty || saving}
          onClick={save}
        >
          <Save /> Save permissions
        </Button>
      )}
    </div>
  )
}
