"use client"

import { useState } from "react"
import Link from "next/link"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, MailCheck, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/lib/validators/auth"
import { useTenant } from "@/components/layout/tenant-provider"
import { authClient } from "@/lib/auth-client"
import { devResetLinkFor } from "@/server/auth/actions"

export function ForgotPasswordForm() {
  const emailDomain = useTenant().settings.supportEmail.split("@")[1]
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [devLink, setDevLink] = useState<string | null>(null)
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  async function onSubmit({ email }: ForgotPasswordValues) {
    // The answer is the same whether or not the account exists.
    await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    })
    setDevLink(await devResetLinkFor(email))
    setSentTo(email)
  }

  if (sentTo) {
    // Same message whether or not the account exists, so emails can't be probed.
    return (
      <div className="rounded-xl border bg-card p-6 text-center">
        <MailCheck className="mx-auto size-10 text-ocean-500 dark:text-wave-400" />
        <h2 className="mt-3 font-semibold">Check your inbox</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          If an account matches{" "}
          <span className="font-medium text-foreground">{sentTo}</span>, we have
          sent a link to reset the password. The link expires in 30 minutes.
        </p>
        <div className="mt-5 grid gap-2">
          {devLink && (
            <Button nativeButton={false} render={<a href={devLink} />}>
              Open the reset link (development only)
            </Button>
          )}
          <Button variant="ghost" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-5">
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                {...field}
                id="email"
                type="email"
                autoComplete="email"
                placeholder={`you@${emailDomain}`}
                aria-invalid={fieldState.invalid}
                className="h-10"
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
            <Send />
          )}
          Send reset link
        </Button>
        <Link
          href="/login"
          className="text-center text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to sign-in
        </Link>
      </FieldGroup>
    </form>
  )
}
