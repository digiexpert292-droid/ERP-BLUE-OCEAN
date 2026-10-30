"use client"

import { useState } from "react"
import { Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { TrainerSwitchList } from "@/components/access/access-level"
import { defaultTrainerSwitches, type TrainerPermissionKey } from "@/lib/rbac"

export function TrainerPermissionsPanel({
  name,
  initial,
}: {
  name: string
  initial: Partial<Record<TrainerPermissionKey, boolean>>
}) {
  const [values, setValues] = useState({
    ...defaultTrainerSwitches(),
    ...initial,
  })
  const [dirty, setDirty] = useState(false)

  return (
    <div className="grid gap-3">
      <TrainerSwitchList
        values={values}
        onChange={(k, v) => {
          setValues((s) => ({ ...s, [k]: v }))
          setDirty(true)
        }}
      />
      <Button
        className="justify-self-end"
        disabled={!dirty}
        onClick={() => {
          setDirty(false)
          toast.success(`Permissions updated for ${name}`, {
            description: "Logged in the audit log. (Demo)",
          })
        }}
      >
        <Save /> Save permissions
      </Button>
    </div>
  )
}
