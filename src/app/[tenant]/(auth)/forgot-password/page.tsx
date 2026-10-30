import type { Metadata } from "next"
import { KeyRound } from "lucide-react"
import { AuthHeader } from "@/components/auth/auth-header"
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form"

export const metadata: Metadata = { title: "Forgot password" }

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeader
        icon={KeyRound}
        title="Forgot your password?"
        description="Enter your email or phone and we'll send you a reset link."
      />
      <ForgotPasswordForm />
    </>
  )
}
