import type { Metadata } from "next"
import { Suspense } from "react"
import { AuthHeader } from "@/components/auth/auth-header"
import { DemoInstitutes } from "@/components/auth/demo-institutes"
import { LoginForm } from "@/components/auth/login-form"
import { TenantText } from "@/components/layout/tenant-provider"

export const metadata: Metadata = { title: "Sign in" }

export default async function LoginPage({
  params,
}: PageProps<"/[tenant]/login">) {
  const { tenant } = await params
  return (
    <>
      <AuthHeader
        title="Welcome back"
        description={
          <>
            Sign in to <TenantText field="displayName" /> with your email or
            phone number.
          </>
        }
      />
      {/* The form reads ?next= from the URL, so it renders after prerendering. */}
      <Suspense>
        <LoginForm />
      </Suspense>
      <DemoInstitutes current={tenant} />
    </>
  )
}
