"use client"

import { useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, KeyRound, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { authClient } from "@/lib/auth-client"
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/lib/validators/auth"

type ChangePasswordDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const empty: ChangePasswordValues = { current: "", password: "", confirm: "" }

/**
 * The signed-in person changes their own password (needs the current one).
 * Every other device is signed out; this one stays signed in.
 */
export function ChangePasswordDialog({
  open,
  onOpenChange,
}: ChangePasswordDialogProps) {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: empty,
  })
  const password = useWatch({ control: form.control, name: "password" })

  function close(next: boolean) {
    if (!next) {
      form.reset(empty)
      setError(null)
    }
    onOpenChange(next)
  }

  async function onSubmit(values: ChangePasswordValues) {
    setError(null)
    const { error: failed } = await authClient.changePassword({
      currentPassword: values.current,
      newPassword: values.password,
      revokeOtherSessions: true,
    })
    if (failed) {
      setError(
        failed.status === 429
          ? "Too many tries. Wait a minute and try again."
          : failed.code === "INVALID_PASSWORD"
            ? "Your current password is not right."
            : "The password could not be changed. Try again.",
      )
      return
    }
    toast.success("Password changed. Other devices were signed out.")
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
            <DialogDescription>
              You stay signed in here; other devices are signed out.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-5 gap-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Controller
              name="current"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="current-password">
                    Current password
                  </FieldLabel>
                  <PasswordInput
                    {...field}
                    id="current-password"
                    autoComplete="current-password"
                    aria-invalid={fieldState.invalid}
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
                  <FieldLabel htmlFor="new-password">New password</FieldLabel>
                  <PasswordInput
                    {...field}
                    id="new-password"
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
                  <FieldLabel htmlFor="confirm-password">
                    Confirm new password
                  </FieldLabel>
                  <PasswordInput
                    {...field}
                    id="confirm-password"
                    autoComplete="new-password"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => close(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <KeyRound />
              )}
              Change password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
