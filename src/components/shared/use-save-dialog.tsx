"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ActionResult } from "@/server/actions/define-action"

export type Values = Record<string, string>

/** Dialog form that saves through a server action and refreshes the page. */
export function useSaveDialog(
  save: (values: Values) => Promise<ActionResult<unknown>>,
  empty: Values,
  done: string,
) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [saving, startSaving] = useTransition()

  const field = (key: string) => ({
    value: values[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues({ ...values, [key]: e.target.value }),
    "aria-invalid": errors[key] ? true : undefined,
  })
  const error = (key: string) =>
    errors[key]?.[0] && (
      <p className="text-xs text-destructive">{errors[key][0]}</p>
    )

  const submit = () =>
    startSaving(async () => {
      const result = await save(values)
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        toast.error(result.error)
        return
      }
      toast.success(done)
      setValues(empty)
      setErrors({})
      setOpen(false)
      router.refresh()
    })

  /** Opens the dialog filled with a record's values (edit forms). */
  const openWith = (record: Values) => {
    setValues(record)
    setErrors({})
    setOpen(true)
  }

  return {
    open,
    setOpen,
    openWith,
    values,
    setValues,
    field,
    error,
    submit,
    saving,
  }
}
