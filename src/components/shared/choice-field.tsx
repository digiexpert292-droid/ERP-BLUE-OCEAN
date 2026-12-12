"use client"

import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Small controlled fields for quick-entry dialogs (front desk, admissions),
// where a full react-hook-form setup would be more code than the form itself.

type Option = string | { value: string; label: string }
const asItem = (o: Option) =>
  typeof o === "string" ? { value: o, label: o } : o

export function ChoiceField({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}) {
  const items = options.map(asItem)
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value}
        items={items}
        onValueChange={(v) => v && onChange(v)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

export function InputField({
  id,
  label,
  value,
  onChange,
  error,
  ...rest
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | null
} & Omit<React.ComponentProps<typeof Input>, "id" | "value" | "onChange">) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
