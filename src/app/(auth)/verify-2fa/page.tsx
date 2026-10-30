import type { Metadata } from "next"
import { Suspense } from "react"
import { ShieldCheck } from "lucide-react"
import { AuthHeader } from "@/components/auth/auth-header"
import { Verify2faForm } from "@/components/auth/verify-2fa-form"

export const metadata: Metadata = { title: "Two-step verification" }

export default function Verify2faPage() {
  return (
    <>
      <AuthHeader
        icon={ShieldCheck}
        title="Two-step verification"
        description="Staff accounts confirm each sign-in with a one-time code."
      />
      <Suspense>
        <Verify2faForm />
      </Suspense>
    </>
  )
}
