"use client"

import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"

export function PasswordInput(
  props: Omit<React.ComponentProps<typeof Input>, "type">,
) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        className="h-10 pr-10"
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

/** Simple strength score: length, case mix, digit, symbol. */
export function passwordStrength(value: string) {
  let score = 0
  if (value.length >= 8) score++
  if (value.length >= 12) score++
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++
  if (/\d/.test(value)) score++
  if (/[^A-Za-z0-9]/.test(value)) score++
  const label =
    score <= 2 ? "Weak" : score <= 3 ? "Fair" : score === 4 ? "Good" : "Strong"
  return { score, label }
}

export function PasswordStrength({ value }: { value: string }) {
  const { score, label } = passwordStrength(value)
  const colors = [
    "bg-destructive",
    "bg-destructive",
    "bg-warning",
    "bg-ocean-500",
    "bg-success",
  ]
  return (
    <div className="grid gap-1.5" aria-live="polite">
      <div className="grid grid-cols-5 gap-1">
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full ${i < score ? colors[score - 1] : "bg-muted"}`}
          />
        ))}
      </div>
      {value && (
        <p className="text-xs text-muted-foreground">Strength: {label}</p>
      )}
    </div>
  )
}

export const passwordRules =
  "At least 8 characters with upper and lower case letters and a number."
