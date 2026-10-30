"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, Info, Loader2, ShieldCheck } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { DEMO_OTP, users } from "@/lib/mock/users"
import {
  PENDING_2FA_COOKIE,
  homeForRole,
  readCookie,
  readPending2fa,
  safeNext,
  startSession,
} from "@/lib/session"

const RESEND_SECONDS = 30

function maskEmail(email: string) {
  const [name, domain] = email.split("@")
  return `${name!.slice(0, 2)}${"•".repeat(Math.max(name!.length - 2, 1))}@${domain}`
}

export function Verify2faForm() {
  const router = useRouter()
  const next = safeNext(useSearchParams().get("next"))
  // Re-read on the client only; the server never sees this cookie value.
  const pendingRaw = useSyncExternalStore(
    () => () => {},
    () => readCookie(PENDING_2FA_COOKIE) ?? "",
    () => null,
  )
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  if (pendingRaw === null) return null // first server render
  const pending = pendingRaw ? readPending2fa() : null
  const user = pending && users.find((u) => u.id === pending.userId)

  if (!pending || !user) {
    return (
      <Alert>
        <Info />
        <AlertDescription>
          Your sign-in step has expired.{" "}
          <Link href="/login" className="font-medium text-ocean-500 underline">
            Sign in again
          </Link>
          .
        </AlertDescription>
      </Alert>
    )
  }

  async function verify(value: string) {
    if (!pending) return
    setError(null)
    setVerifying(true)
    await new Promise((r) => setTimeout(r, 500))
    if (value !== DEMO_OTP) {
      setVerifying(false)
      setCode("")
      setError("That code is not correct. Check the latest code and try again.")
      return
    }
    startSession(
      { userId: pending.userId, role: pending.role },
      pending.remember,
    )
    router.push(next ?? homeForRole(pending.role))
  }

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        We sent a 6-digit code to{" "}
        <span className="font-medium text-foreground">
          {maskEmail(user.email)}
        </span>
        .
      </p>

      <Alert className="border-wave-200 bg-wave-50 dark:border-wave-400/20 dark:bg-wave-400/10">
        <Info />
        <AlertDescription>
          Demo mode: the code is{" "}
          <span className="font-mono font-semibold">{DEMO_OTP}</span>
        </AlertDescription>
      </Alert>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <InputOTP
        maxLength={6}
        value={code}
        onChange={setCode}
        onComplete={verify}
        disabled={verifying}
        autoFocus
        inputMode="numeric"
        pattern="^\d*$"
        aria-label="6-digit verification code"
        containerClassName="justify-center"
      >
        <InputOTPGroup className="*:data-[slot=input-otp-slot]:size-11 *:data-[slot=input-otp-slot]:text-lg">
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
          <InputOTPSlot index={2} />
        </InputOTPGroup>
        <InputOTPSeparator />
        <InputOTPGroup className="*:data-[slot=input-otp-slot]:size-11 *:data-[slot=input-otp-slot]:text-lg">
          <InputOTPSlot index={3} />
          <InputOTPSlot index={4} />
          <InputOTPSlot index={5} />
        </InputOTPGroup>
      </InputOTP>

      <Button
        size="lg"
        className="h-10 w-full"
        disabled={code.length !== 6 || verifying}
        onClick={() => verify(code)}
      >
        {verifying ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
        {verifying ? "Verifying…" : "Verify and continue"}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <Link
          href="/login"
          className="text-muted-foreground hover:text-foreground"
        >
          ← Use another account
        </Link>
        <button
          type="button"
          disabled={cooldown > 0}
          onClick={() => setCooldown(RESEND_SECONDS)}
          className="font-medium text-ocean-500 disabled:text-muted-foreground dark:text-wave-400"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </div>
  )
}
