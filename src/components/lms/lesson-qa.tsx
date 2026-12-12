"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MessageCircleQuestion, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { askQuestion } from "@/server/modules/lms/actions"

export type LessonQuestion = {
  id: string
  by: string
  mine: boolean
  body: string
  answer?: string
  answeredBy?: string
}

/** Questions about a lesson from everyone on the course, answered by the trainer. */
export function LessonQA({
  lessonId,
  items,
}: {
  lessonId: string
  items: LessonQuestion[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [text, setText] = useState("")

  function ask() {
    const body = text.trim()
    startTransition(async () => {
      const result = await askQuestion({ lessonId, body })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setText("")
      toast.success("Question sent to your trainer")
      router.refresh()
    })
  }

  return (
    <div className="grid gap-3">
      {items.length ? (
        <ul className="grid gap-3">
          {items.map((q) => (
            <li key={q.id} className="rounded-lg border p-3 text-sm">
              <p className="flex items-start gap-2">
                <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="whitespace-pre-line">
                  <span className="font-medium">{q.mine ? "You" : q.by}: </span>
                  {q.body}
                </span>
              </p>
              {q.answer ? (
                <p className="mt-2 rounded-md bg-muted/60 p-2 whitespace-pre-line">
                  <span className="font-medium">{q.answeredBy}: </span>
                  {q.answer}
                </p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  Waiting for the trainer to answer.
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No questions yet.</p>
      )}
      <div className="grid gap-2">
        <Textarea
          aria-label="Ask a question"
          rows={3}
          maxLength={2000}
          placeholder="Ask a question about this lesson…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          className="w-fit"
          disabled={text.trim().length < 5 || pending}
          onClick={ask}
        >
          <Send /> Ask
        </Button>
      </div>
    </div>
  )
}
