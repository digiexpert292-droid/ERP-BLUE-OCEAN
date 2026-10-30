import type { Metadata } from "next"
import { LockKeyhole } from "lucide-react"
import { AuthHeader } from "@/components/auth/auth-header"
import { NewPasswordForm } from "@/components/auth/new-password-form"

export const metadata: Metadata = { title: "Reset password" }

// Opened from the emailed link; the backend phase validates its one-time token.
export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeader
        icon={LockKeyhole}
        title="Set a new password"
        description="Choose a strong password you don't use anywhere else."
      />
      <NewPasswordForm
        submitLabel="Update password"
        successTitle="Password updated"
        successText="You can now sign in with your new password."
      />
    </>
  )
}
