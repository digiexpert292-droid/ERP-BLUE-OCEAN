"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { authClient } from "@/lib/auth-client"

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
] as const

type IdleLogoutProps = {
  /** Minutes of inactivity before the warning appears. */
  idleMinutes?: number
  /** Seconds the warning stays before signing out. */
  warningSeconds?: number
}

/** Plan security rule: automatic logout after inactivity, with a short warning first. */
export function IdleLogout({
  idleMinutes = 15,
  warningSeconds = 60,
}: IdleLogoutProps) {
  const router = useRouter()
  const [warning, setWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(warningSeconds)
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const signOut = useCallback(() => {
    void authClient.signOut().then(() => router.push("/login?reason=idle"))
  }, [router])

  const restart = useCallback(() => {
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => {
      setSecondsLeft(warningSeconds)
      setWarning(true)
    }, idleMinutes * 60_000)
  }, [idleMinutes, warningSeconds])

  // Any activity restarts the idle clock while the warning is not showing.
  useEffect(() => {
    if (warning) return
    restart()
    let last = 0
    const onActivity = () => {
      const now = performance.now()
      if (now - last > 1000) {
        last = now
        restart()
      }
    }
    ACTIVITY_EVENTS.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true }),
    )
    return () => {
      clearTimeout(idleTimer.current)
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity))
    }
  }, [warning, restart])

  useEffect(() => {
    if (!warning) return
    if (secondsLeft <= 0) {
      signOut()
      return
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [warning, secondsLeft, signOut])

  return (
    <Dialog open={warning} onOpenChange={(open) => !open && setWarning(false)}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader>
          <span className="mb-2 grid size-10 place-items-center rounded-xl bg-warning/10 text-warning">
            <Clock className="size-5" />
          </span>
          <DialogTitle>Are you still there?</DialogTitle>
          <DialogDescription>
            For security you will be signed out in{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {secondsLeft}s
            </span>{" "}
            because of inactivity.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={signOut}>
            Sign out now
          </Button>
          <Button onClick={() => setWarning(false)}>Stay signed in</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
