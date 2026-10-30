"use client"

import { useState } from "react"
import Link from "next/link"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  PasswordInput,
  PasswordStrength,
  passwordRules,
} from "@/components/auth/password-input"
import {
  newPasswordSchema,
  type NewPasswordValues,
} from "@/lib/validators/auth"

type NewPasswordFormProps = {
  submitLabel: string
  successTitle: string
  successText: string
}

/** Shared by reset-password and invite set-password. */
export function NewPasswordForm({
  submitLabel,
  successTitle,
  successText,
}: NewPasswordFormProps) {
  const [done, setDone] = useState(false)
  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  })
  const password = useWatch({ control: form.control, name: "password" })

  async function onSubmit() {
    await new Promise((r) => setTimeout(r, 600)) // stands in for the API call
    setDone(true)
  }

  if (done) {
    return (
      <div className="rounded-xl border bg-card p-6 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" />
        <h2 className="mt-3 font-semibold">{successTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{successText}</p>
        <Button
          className="mt-5 w-full"
          nativeButton={false}
          render={<Link href="/login" />}
        >
          Go to sign-in
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-5">
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="password">New password</FieldLabel>
              <PasswordInput
                {...field}
                id="password"
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
              />
              <PasswordStrength value={password} />
              {fieldState.error ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>{passwordRules}</FieldDescription>
              )}
            </Field>
          )}
        />
        <Controller
          name="confirm"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="confirm">Confirm password</FieldLabel>
              <PasswordInput
                {...field}
                id="confirm"
                autoComplete="new-password"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Button
          type="submit"
          size="lg"
          className="h-10 w-full"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <Loader2 className="animate-spin" />
          ) : (
            <KeyRound />
          )}
          {submitLabel}
        </Button>
      </FieldGroup>
    </form>
  )
}
