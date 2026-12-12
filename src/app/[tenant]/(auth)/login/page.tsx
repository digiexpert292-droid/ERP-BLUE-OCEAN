import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { BadgeCheck } from "lucide-react"
import { AuthHeader } from "@/components/auth/auth-header"
import { LoginForm } from "@/components/auth/login-form"
import { TenantText } from "@/components/layout/tenant-provider"

export const metadata: Metadata = { title: "Sign in" }

export default function LoginPage() {
  return (
    <>
      <AuthHeader
        title="Welcome back"
        description={
          <>
            Sign in to <TenantText field="displayName" /> with your email.
          </>
        }
      />
      {/* The form reads ?next= from the URL, so it renders after prerendering. */}
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="mt-6 border-t pt-4 text-center text-sm text-muted-foreground">
        Checking a certificate?{" "}
        <Link
          href="/verify"
          className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
        >
          <BadgeCheck className="size-4" /> Verify it here
        </Link>
      </p>
    </>
  )
}
