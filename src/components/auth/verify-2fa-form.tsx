"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { TWO_FACTOR_EMAIL } from "@/components/auth/login-form"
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
import { authClient } from "@/lib/auth-client"
import { safeNext } from "@/lib/session"
import { completeSignIn, devOtpFor } from "@/server/auth/actions"

const RESEND_SECONDS = 30

function maskEmail(email: string) {
  const [name, domain] = email.split("@")
  return `${name!.slice(0, 2)}${"•".repeat(Math.max(name!.length - 2, 1))}@${domain}`
}

export function Verify2faForm() {
  const router = useRouter()
  const next = safeNext(useSearchParams().get("next"))
  // Set by the login form; read on the client only.
  const email = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(TWO_FACTOR_EMAIL) ?? "",
    () => null,
  )
  const [devCode, setDevCode] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)

  // Send the first code as soon as the page opens.
  useEffect(() => {
    if (email) void sendCode(email)
  }, [email])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  async function sendCode(to: string) {
    await authClient.twoFactor.sendOtp()
    setDevCode(await devOtpFor(to))
  }

  if (email === null) return null // first server render

  if (!email) {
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
    setError(null)
    setVerifying(true)
    const { error: otpError } = await authClient.twoFactor.verifyOtp({
      code: value,
    })
    if (otpError) {
      setVerifying(false)
      setCode("")
      setError("That code is not correct. Check the latest code and try again.")
      return
    }
    const result = await completeSignIn()
    if (!result.ok) {
      setVerifying(false)
      setError(result.error)
      return
    }
    sessionStorage.removeItem(TWO_FACTOR_EMAIL)
    router.push(next ?? result.home)
    router.refresh()
  }

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        We sent a 6-digit code to{" "}
        <span className="font-medium text-foreground">{maskEmail(email)}</span>.
      </p>

      {devCode && (
        <Alert className="border-wave-200 bg-wave-50 dark:border-wave-400/20 dark:bg-wave-400/10">
          <Info />
          <AlertDescription>
            Development: the code is{" "}
            <span className="font-mono font-semibold">{devCode}</span>
          </AlertDescription>
        </Alert>
      )}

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
          onClick={() => {
            setCooldown(RESEND_SECONDS)
            void sendCode(email)
          }}
          className="font-medium text-ocean-500 disabled:text-muted-foreground dark:text-wave-400"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </div>
  )
}
