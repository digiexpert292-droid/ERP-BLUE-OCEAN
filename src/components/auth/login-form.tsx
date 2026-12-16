"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Clock, Loader2, LogIn } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/auth/password-input"
import { authClient } from "@/lib/auth-client"
import { safeNext } from "@/lib/session"
import { completeSignIn } from "@/server/auth/actions"
import { loginSchema, type LoginValues } from "@/lib/validators/auth"
import { useTenant } from "@/components/layout/tenant-provider"

/** sessionStorage key: the email waiting for its 2-step code. */
export const TWO_FACTOR_EMAIL = "bo_2fa_email"

export function LoginForm() {
  const emailDomain = useTenant().settings.supportEmail.split("@")[1]
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const reason = params.get("reason")
  const signedOutNotice =
    reason === "idle"
      ? "You were signed out after a period of inactivity."
      : reason === "expired"
        ? "Your session ended. Please sign in again."
        : null
  const [error, setError] = useState<string | null>(null)
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: "", password: "", remember: true },
  })
  const { isSubmitting } = form.formState

  async function onSubmit(values: LoginValues) {
    setError(null)
    const { data, error: signInError } = await authClient.signIn.email({
      email: values.login,
      password: values.password,
      rememberMe: values.remember,
    })
    if (signInError || !data) {
      // Only a rejected email/password is "incorrect"; anything else (server
      // down, blocked origin) must not look like a wrong password.
      const status = signInError?.status
      setError(
        status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : status === 401 || status === 400
            ? "Email or password is incorrect."
            : "Something went wrong. Please try again.",
      )
      return
    }
    // Accounts with 2-step sign-in get a code first.
    if ("twoFactorRedirect" in data && data.twoFactorRedirect) {
      sessionStorage.setItem(TWO_FACTOR_EMAIL, values.login)
      router.push(
        next ? `/verify-2fa?next=${encodeURIComponent(next)}` : "/verify-2fa",
      )
      return
    }
    const result = await completeSignIn()
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.push(next ?? result.home)
    router.refresh()
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {signedOutNotice && !error && (
        <Alert className="mb-5">
          <Clock />
          <AlertDescription>{signedOutNotice}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive" className="mb-5">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <FieldGroup className="gap-5">
        <Controller
          name="login"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="login">Email</FieldLabel>
              <Input
                {...field}
                id="login"
                type="email"
                autoComplete="username"
                placeholder={`you@${emailDomain}`}
                aria-invalid={fieldState.invalid}
                className="h-10"
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <div className="flex items-center justify-between">
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-ocean-500 hover:underline dark:text-wave-400"
                >
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                {...field}
                id="password"
                autoComplete="current-password"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="remember"
          control={form.control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox
                id="remember"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
              <FieldLabel htmlFor="remember" className="font-normal">
                Keep me signed in for 30 days
              </FieldLabel>
            </Field>
          )}
        />

        <Button
          type="submit"
          size="lg"
          className="h-10 w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? <Loader2 className="animate-spin" /> : <LogIn />}
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  )
}
