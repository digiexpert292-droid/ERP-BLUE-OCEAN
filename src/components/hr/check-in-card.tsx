"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { LogIn, LogOut } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { OfficeHours } from "@/lib/hr-rules"
import { formatDate } from "@/lib/time"
import { checkIn, checkOut } from "@/server/modules/hr/actions"

/** The viewer's own check-in and check-out for today. */
export function CheckInCard({
  today,
  day,
  office,
}: {
  today: string
  /** Today's record, once there is one. */
  day?: { checkIn?: string; checkOut?: string; status: string }
  office: OfficeHours
}) {
  const router = useRouter()
  const [busy, start] = useTransition()

  function mark(kind: "in" | "out") {
    start(async () => {
      const r = kind === "in" ? await checkIn() : await checkOut()
      if (!r.ok) {
        toast.error(r.error)
        return
      }
      toast.success(`Checked ${kind} at ${r.data.time}`)
      router.refresh()
    })
  }

  return (
    <Card className="mb-6 flex-row flex-wrap items-center justify-between gap-4 p-4">
      <div>
        <h2 className="font-semibold">
          Today ·{" "}
          {formatDate(today, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {!day
            ? `Not checked in yet. Office hours ${office.start}–${office.end}.`
            : [
                day.status,
                day.checkIn && `in at ${day.checkIn}`,
                day.checkOut && `out at ${day.checkOut}`,
              ]
                .filter(Boolean)
                .join(" · ")}
        </p>
      </div>
      {!day && (
        <Button disabled={busy} onClick={() => mark("in")}>
          <LogIn /> Check in
        </Button>
      )}
      {day?.checkIn && !day.checkOut && (
        <Button variant="outline" disabled={busy} onClick={() => mark("out")}>
          <LogOut /> Check out
        </Button>
      )}
    </Card>
  )
}
