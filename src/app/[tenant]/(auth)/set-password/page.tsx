import type { Metadata } from "next"
import { Suspense } from "react"
import Link from "next/link"
import { MailOpen, MailX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthHeader } from "@/components/auth/auth-header"
import { SetPasswordForm } from "@/components/auth/token-password-forms"
import { readInvite } from "@/server/auth/invites"

export const metadata: Metadata = { title: "Activate your account" }

// Opened from the invite link the office sends when it gives someone a login.
async function Invite({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>
}) {
  const raw = (await searchParams).token
  const token = typeof raw === "string" ? raw : ""
  const invite = await readInvite(token)
  if (!invite)
    return (
      <>
        <AuthHeader
          icon={MailX}
          title="This link has expired"
          description="Invite links work once and expire after 7 days. Ask the office to send you a new one."
        />
        <Button
          className="w-full"
          nativeButton={false}
          render={<Link href="/login" />}
        >
          Go to sign-in
        </Button>
      </>
    )
  return (
    <>
      <AuthHeader
        icon={MailOpen}
        title="Activate your account"
        description={
          <>
            Welcome,{" "}
            <span className="font-medium text-foreground">{invite.name}</span>.
            You have been invited as{" "}
            <span className="font-medium text-foreground">{invite.role}</span> (
            {invite.email}). Set a password to get started.
          </>
        }
      />
      <SetPasswordForm token={token} />
    </>
  )
}

export default function SetPasswordPage({
  searchParams,
}: PageProps<"/[tenant]/set-password">) {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <Invite searchParams={searchParams} />
    </Suspense>
  )
}
