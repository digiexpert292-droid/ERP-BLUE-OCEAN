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
import {
  IDLE_STAMP_KEY,
  idleState,
  parseStamp,
  secondsLeft,
} from "@/lib/idle-rules"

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

function readStamp(): number | null {
  try {
    return parseStamp(localStorage.getItem(IDLE_STAMP_KEY))
  } catch {
    return null
  }
}

function writeStamp(at: number) {
  try {
    localStorage.setItem(IDLE_STAMP_KEY, String(at))
  } catch {
    // Storage blocked (private mode): this tab keeps its own clock.
  }
}

/**
 * Plan security rule: automatic logout after inactivity, with a short warning
 * first. The clock is shared by every open tab (see idle-rules), and it runs
 * on real time, so a sleeping laptop or a throttled background tab still
 * counts correctly.
 */
export function IdleLogout({
  idleMinutes = 15,
  warningSeconds = 60,
}: IdleLogoutProps) {
  const router = useRouter()
  const idleMs = idleMinutes * 60_000
  const warningMs = warningSeconds * 1000
  const [warning, setWarning] = useState(false)
  const [left, setLeft] = useState(warningSeconds)
  const lastActivity = useRef(0)
  const signingOut = useRef(false)

  const touch = useCallback(() => {
    const now = Date.now()
    lastActivity.current = now
    writeStamp(now)
  }, [])

  const signOut = useCallback(() => {
    if (signingOut.current) return
    signingOut.current = true
    void authClient
      .signOut()
      .catch(() => undefined)
      .finally(() => router.replace("/login?reason=idle"))
  }, [router])

  // Opening a page counts as activity, so a fresh sign-in starts a fresh clock.
  useEffect(() => {
    touch()
  }, [touch])

  // Activity restarts the clock while the warning is not showing.
  useEffect(() => {
    if (warning) return
    let last = 0
    const onActivity = () => {
      const now = performance.now()
      if (now - last > 1000) {
        last = now
        touch()
      }
    }
    ACTIVITY_EVENTS.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true }),
    )
    return () =>
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity))
  }, [warning, touch])

  // Checks the shared clock every second; another tab's activity hides the warning.
  useEffect(() => {
    const tick = () => {
      const stamp = readStamp() ?? lastActivity.current
      const now = Date.now()
      const state = idleState(stamp, now, idleMs, warningMs)
      if (state === "expired") signOut()
      setWarning(state !== "active")
      setLeft(secondsLeft(stamp, now, idleMs, warningMs))
    }
    const t = setInterval(tick, 1000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [idleMs, warningMs, signOut])

  return (
    <Dialog open={warning} onOpenChange={(open) => !open && touch()}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader>
          <span className="mb-2 grid size-10 place-items-center rounded-xl bg-warning/10 text-warning">
            <Clock className="size-5" />
          </span>
          <DialogTitle>Are you still there?</DialogTitle>
          <DialogDescription>
            For security you will be signed out in{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {left}s
            </span>{" "}
            because of inactivity.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={signOut}>
            Sign out now
          </Button>
          <Button
            onClick={() => {
              touch()
              setWarning(false)
            }}
          >
            Stay signed in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
