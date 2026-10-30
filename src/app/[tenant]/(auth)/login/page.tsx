import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthHeader } from "@/components/auth/auth-header"
import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = { title: "Sign in" }

export default function LoginPage() {
  return (
    <>
      <AuthHeader
        title="Welcome back"
        description="Sign in to Blue Ocean Campus with your email or phone number."
      />
      {/* The form reads ?next= from the URL, so it renders after prerendering. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  )
}
