"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { Rsvp } from "@/lib/mock/communication"

const answers: Rsvp["answer"][] = ["Going", "Maybe", "Not going"]

export function RsvpButtons({
  title,
  initial,
}: {
  title: string
  initial?: Rsvp["answer"]
}) {
  const [answer, setAnswer] = useState(initial)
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
          variant={answer === a ? "default" : "outline"}
          onClick={() => {
            setAnswer(a)
            toast.success(`RSVP saved: ${a}`, { description: title })
          }}
        >
          {a}
        </Button>
      ))}
    </div>
  )
}
