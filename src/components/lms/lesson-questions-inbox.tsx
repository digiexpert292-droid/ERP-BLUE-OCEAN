"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MessageCircleQuestion, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { formatDate } from "@/lib/time"
import { answerQuestion } from "@/server/modules/lms/actions"

export type InboxQuestion = {
  id: string
  lesson: string
  student: string
  body: string
  answer?: string
  askedOn: string
}

/** Students' questions on a course's lessons; unanswered ones first. */
export function LessonQuestionsInbox({
  questions,
  canAnswer,
}: {
  questions: InboxQuestion[]
  canAnswer: boolean
}) {
  const ordered = [
    ...questions.filter((q) => !q.answer),
    ...questions.filter((q) => q.answer),
  ]
  if (!ordered.length)
    return (
      <Card className="p-6 text-sm text-muted-foreground">
        No questions from students on this course yet.
      </Card>
    )
  return (
    <Card className="gap-0 p-0">
      <ul className="divide-y">
        {ordered.map((q) => (
          <QuestionRow key={q.id} q={q} canAnswer={canAnswer} />
        ))}
      </ul>
    </Card>
  )
}

function QuestionRow({
  q,
  canAnswer,
}: {
  q: InboxQuestion
  canAnswer: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [text, setText] = useState(q.answer ?? "")
  const [editing, setEditing] = useState(!q.answer)

  function save() {
    startTransition(async () => {
      const result = await answerQuestion({ id: q.id, answer: text })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      toast.success("Answer sent")
      setEditing(false)
      router.refresh()
    })
  }

  return (
    <li className="grid gap-2 p-4 text-sm">
      <p className="text-xs text-muted-foreground">
        {q.lesson} · {q.student} · {formatDate(q.askedOn)}
      </p>
      <p className="flex items-start gap-2">
        <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="whitespace-pre-line">{q.body}</span>
      </p>
      {canAnswer && editing ? (
        <div className="grid gap-2">
          <Textarea
            aria-label="Answer"
            rows={3}
            maxLength={4000}
            placeholder="Write your answer…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button
            size="sm"
            className="w-fit"
            disabled={text.trim().length < 2 || pending}
            onClick={save}
          >
            <Send /> {q.answer ? "Update answer" : "Answer"}
          </Button>
        </div>
      ) : q.answer ? (
        <div className="flex items-start justify-between gap-2 rounded-md bg-muted/60 p-2">
          <span className="whitespace-pre-line">{q.answer}</span>
          {canAnswer && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Not answered yet.</p>
      )}
    </li>
  )
}
