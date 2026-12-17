"use client"

import { useState, useTransition } from "react"
import { Save } from "lucide-react"
import { toast } from "sonner"
import { saveInstitute } from "@/server/modules/settings/actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SectionTitle } from "@/components/shared/info-list"
import { LogoField } from "@/components/settings/logo-field"

/**
 * Save button for a settings form. Forms that save to the server pass
 * `onSave` and `pending` and show their own result.
 */
export function SaveBar({
  label = "Save changes",
  onSave,
  pending,
}: {
  label?: string
  onSave: () => void
  /** The button waits while the save runs. */
  pending: boolean
}) {
  return (
    <div className="flex justify-end">
      <Button disabled={pending} onClick={onSave}>
        <Save /> {pending ? "Saving…" : label}
      </Button>
    </div>
  )
}

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  type = "text",
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  hint?: string
  type?: string
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

// ---------- Institute ----------

export type InstituteSettings = {
  name: string
  legalName: string
  address: string
  phone: string
  email: string
  website: string
  portal: string
  studentIdPrefix: string
  bankTitle: string
  bankName: string
  iban: string
  officeStart: string
  officeEnd: string
  graceMinutes: string
}

export function InstituteForm({
  initial,
  logo: initialLogo,
}: {
  initial: InstituteSettings
  logo: string
}) {
  const [d, setD] = useState(initial)
  const [logo, setLogo] = useState(initialLogo)
  const [saving, startSaving] = useTransition()
  const save = () =>
    startSaving(async () => {
      const result = await saveInstitute(d)
      if (!result.ok) {
        const fieldError = Object.values(result.fieldErrors ?? {})[0]?.[0]
        toast.error(fieldError ?? result.error)
        return
      }
      toast.success("Institute details saved")
    })
  const set = (k: keyof InstituteSettings) => (v: string) =>
    setD({ ...d, [k]: v })
  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Logo"
            description="Saves as soon as you upload it."
          />
          <LogoField logo={logo} onChange={setLogo} />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Institute"
            description="Shown on receipts, transcripts and certificates."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="s-name"
              label="Display name"
              value={d.name}
              onChange={set("name")}
            />
            <TextField
              id="s-legal"
              label="Legal name"
              value={d.legalName}
              onChange={set("legalName")}
            />
            <div className="sm:col-span-2">
              <TextField
                id="s-addr"
                label="Address"
                value={d.address}
                onChange={set("address")}
              />
            </div>
            <TextField
              id="s-phone"
              label="Phone"
              value={d.phone}
              onChange={set("phone")}
            />
            <TextField
              id="s-email"
              label="Email"
              type="email"
              value={d.email}
              onChange={set("email")}
            />
            <TextField
              id="s-web"
              label="Website"
              value={d.website}
              onChange={set("website")}
            />
            <TextField
              id="s-portal"
              label="Portal address"
              value={d.portal}
              onChange={set("portal")}
              hint="Used in QR codes on certificates."
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle title="Student IDs" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="s-prefix"
              label="Student ID prefix"
              value={d.studentIdPrefix}
              onChange={set("studentIdPrefix")}
              hint={`New students get IDs like ${d.studentIdPrefix}0001.`}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Bank account"
            description="Printed on fee challans."
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="s-bank-title"
              label="Account title"
              value={d.bankTitle}
              onChange={set("bankTitle")}
            />
            <TextField
              id="s-bank-name"
              label="Bank and branch"
              value={d.bankName}
              onChange={set("bankName")}
            />
            <TextField
              id="s-iban"
              label="IBAN"
              value={d.iban}
              onChange={set("iban")}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <SectionTitle
            title="Office hours"
            description="Staff attendance counts lateness from the start time. A check-in after the grace minutes is late."
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="s-office-start"
              label="Opens at"
              type="time"
              value={d.officeStart}
              onChange={set("officeStart")}
            />
            <TextField
              id="s-office-end"
              label="Closes at"
              type="time"
              value={d.officeEnd}
              onChange={set("officeEnd")}
            />
            <TextField
              id="s-grace"
              label="Grace (minutes)"
              value={d.graceMinutes}
              onChange={set("graceMinutes")}
            />
          </div>
        </CardContent>
      </Card>
      <SaveBar onSave={save} pending={saving} />
    </div>
  )
}
