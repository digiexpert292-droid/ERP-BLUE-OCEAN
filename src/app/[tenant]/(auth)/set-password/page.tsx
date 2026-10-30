import type { Metadata } from "next"
import { MailOpen } from "lucide-react"
import { AuthHeader } from "@/components/auth/auth-header"
import { NewPasswordForm } from "@/components/auth/new-password-form"

export const metadata: Metadata = { title: "Activate your account" }

// Invite link sent when an admin adds a trainer, staff member or student (mock invite shown).
export default function SetPasswordPage() {
  return (
    <>
      <AuthHeader
        icon={MailOpen}
        title="Activate your account"
        description={
          <>
            Welcome,{" "}
            <span className="font-medium text-foreground">Nadia Hussain</span>.
            You have been invited as a{" "}
            <span className="font-medium text-foreground">Trainer</span> for L7
            Strategic Mgmt M1. Set a password to get started.
          </>
        }
      />
      <NewPasswordForm
        submitLabel="Activate account"
        successTitle="Your account is ready"
        successText="Sign in with your email and the password you just set."
      />
    </>
  )
}
