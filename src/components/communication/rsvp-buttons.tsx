"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { Rsvp } from "@/lib/comms-rules"
import { rsvp } from "@/server/modules/comms/actions"

const answers: Rsvp["answer"][] = ["Going", "Maybe", "Not going"]

export function RsvpButtons({
  eventId,
  title,
  initial,
  disabled,
}: {
  eventId: string
  title: string
  initial?: Rsvp["answer"]
  disabled?: boolean
}) {
  const [answer, setAnswer] = useState(initial)
  const [pending, startTransition] = useTransition()

  function pick(a: Rsvp["answer"]) {
    const before = answer
    setAnswer(a)
    startTransition(async () => {
      const r = await rsvp({ eventId, answer: a })
      if (r.ok) toast.success(`RSVP saved: ${a}`, { description: title })
      else {
        setAnswer(before)
        toast.error(r.error)
      }
    })
  }

  return (
    <div
      className="flex flex-wrap gap-2"
      role="radiogroup"
      aria-label={`RSVP for ${title}`}
    >
      {answers.map((a) => (
        <Button
          key={a}
          size="sm"
          role="radio"
          aria-checked={answer === a}
          disabled={disabled || pending}
          variant={answer === a ? "default" : "outline"}
          onClick={() => pick(a)}
        >
          {a}
        </Button>
      ))}
    </div>
  )
}
