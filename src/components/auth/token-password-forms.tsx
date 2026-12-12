"use client"

import { NewPasswordForm } from "@/components/auth/new-password-form"
import { authClient } from "@/lib/auth-client"
import { acceptInviteLink } from "@/server/auth/actions"

/** Invite link: creates the account with the chosen password. */
export function SetPasswordForm({ token }: { token: string }) {
  return (
    <NewPasswordForm
      submitLabel="Activate account"
      successTitle="Your account is ready"
      successText="Sign in with your email and the password you just set."
      submit={async (values) => {
        const result = await acceptInviteLink({ ...values, token })
        if (!result.ok) return result
        return result.existingAccount
          ? {
              ok: true,
              note: "This email already had an account, so its password stays the same. Sign in with that password.",
            }
          : { ok: true }
      }}
    />
  )
}

/** Forgot-password link: sets a new password and signs out other devices. */
export function ResetPasswordForm({ token }: { token: string }) {
  return (
    <NewPasswordForm
      submitLabel="Update password"
      successTitle="Password updated"
      successText="You can now sign in with your new password."
      submit={async (values) => {
        const { error } = await authClient.resetPassword({
          newPassword: values.password,
          token,
        })
        return error
          ? {
              ok: false,
              error:
                "This reset link is not valid any more. Ask for a new one from Forgot password.",
            }
          : { ok: true }
      }}
    />
  )
}
