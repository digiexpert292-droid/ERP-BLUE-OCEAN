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
import { DEMO_PASSWORD, demoAccounts, findUserByLogin } from "@/lib/mock/users"
import { isStaffRole } from "@/lib/rbac"
import {
  homeForRole,
  safeNext,
  startPending2fa,
  startSession,
} from "@/lib/session"
import { loginSchema, type LoginValues } from "@/lib/validators/auth"
import { useTenant } from "@/components/layout/tenant-provider"

export function LoginForm() {
  const emailDomain = useTenant().settings.supportEmail.split("@")[1]
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const signedOutIdle = params.get("reason") === "idle"
  const [error, setError] = useState<string | null>(null)
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: "", password: "", remember: true },
  })
  const { isSubmitting } = form.formState

  async function onSubmit(values: LoginValues) {
    setError(null)
    await new Promise((r) => setTimeout(r, 500)) // stands in for the API round trip
    const user = findUserByLogin(values.login)
    if (!user || values.password !== DEMO_PASSWORD) {
      setError("Email/phone or password is incorrect.")
      return
    }
    if (user.status === "Deactivated") {
      setError("This account is deactivated. Please contact the front desk.")
      return
    }
    const session = { userId: user.id, role: user.role }
    // Staff sign in with a second step (plan: two-step login for staff).
    if (isStaffRole(user.role)) {
      startPending2fa(session, values.remember)
      router.push(
        next ? `/verify-2fa?next=${encodeURIComponent(next)}` : "/verify-2fa",
      )
      return
    }
    startSession(session, values.remember)
    router.push(next ?? homeForRole(user.role))
  }

  function fillDemo(email: string) {
    form.setValue("login", email, { shouldValidate: true })
    form.setValue("password", DEMO_PASSWORD, { shouldValidate: true })
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {signedOutIdle && !error && (
        <Alert className="mb-5">
          <Clock />
          <AlertDescription>
            You were signed out after a period of inactivity.
          </AlertDescription>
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
              <FieldLabel htmlFor="login">Email or phone</FieldLabel>
              <Input
                {...field}
                id="login"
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

      <div className="mt-8 rounded-xl border border-dashed p-4">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Demo accounts
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {demoAccounts.map((a) => (
            <Button
              key={a.email}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fillDemo(a.email)}
            >
              {a.label}
            </Button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Fills the form with sample data. Staff accounts then ask for a 2-step
          code (shown on the next screen).
        </p>
      </div>
    </form>
  )
}
