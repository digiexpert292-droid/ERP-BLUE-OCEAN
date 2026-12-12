import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { LockKeyhole, MailX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthHeader } from "@/components/auth/auth-header"
import { ResetPasswordForm } from "@/components/auth/token-password-forms"

export const metadata: Metadata = { title: "Reset password" }

// Opened from the emailed link; Better Auth checks the token and sends the
// person here with ?token=… (or ?error=INVALID_TOKEN).
async function Reset({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string | string[]
    error?: string | string[]
  }>
}) {
  const { token, error } = await searchParams
  if (typeof token !== "string" || !token || error)
    return (
      <>
        <AuthHeader
          icon={MailX}
          title="This link has expired"
          description="Reset links work once and expire after 30 minutes. Ask for a new one."
        />
        <Button
          className="w-full"
          nativeButton={false}
          render={<Link href="/forgot-password" />}
        >
          Send a new link
        </Button>
      </>
    )
  return (
    <>
      <AuthHeader
        icon={LockKeyhole}
        title="Set a new password"
        description="Choose a strong password you don't use anywhere else. You will be signed out on other devices."
      />
      <ResetPasswordForm token={token} />
    </>
  )
}

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/[tenant]/reset-password">) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <Reset searchParams={searchParams} />
    </Suspense>
  )
}
