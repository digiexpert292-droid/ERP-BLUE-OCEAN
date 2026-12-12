"use client"

import { useState, useTransition } from "react"
import { CheckCircle2, Star } from "lucide-react"
import { toast } from "sonner"
import { answerSurvey } from "@/server/modules/engagement/actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { SectionTitle } from "@/components/shared/info-list"
import type { SurveyQuestion } from "@/lib/engagement-rules"
import { cn } from "@/lib/utils"

/** A student answering an open survey; stars and choices are required, comments optional. */
export function SurveyForm({
  surveyId,
  title,
  anonymous,
  closesLabel,
  questions,
}: {
  surveyId: string
  title: string
  anonymous: boolean
  closesLabel: string
  questions: SurveyQuestion[]
}) {
  const [answers, setAnswers] = useState<Record<string, string | number>>({})
  const [sent, setSent] = useState(false)
  const [pending, start] = useTransition()
  const missing = questions.filter(
    (q) => q.kind !== "text" && answers[q.id] === undefined,
  )
  const set = (id: string, v: string | number) =>
    setAnswers((a) => ({ ...a, [id]: v }))

  if (sent)
    return (
      <Card>
        <CardContent className="flex items-center gap-3 text-sm">
          <CheckCircle2 className="size-5 text-success" />
          Thank you — your answers to “{title}” were sent.
        </CardContent>
      </Card>
    )

  return (
    <Card>
      <CardContent className="grid gap-5">
        <SectionTitle
          title={title}
          description={`${anonymous ? "Anonymous — your name is not shown." : "Your name is shown with your answers."} Closes ${closesLabel}.`}
        />
        {questions.map((q, i) => (
          <fieldset key={q.id} className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">
              {i + 1}. {q.text}
            </legend>
            {q.kind === "rating" && (
              <div className="flex gap-1" role="radiogroup" aria-label={q.text}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={answers[q.id] === n}
                    aria-label={`${n} star${n > 1 ? "s" : ""}`}
                    onClick={() => set(q.id, n)}
                  >
                    <Star
                      className={cn(
                        "size-7",
                        Number(answers[q.id] ?? 0) >= n
                          ? "fill-warning text-warning"
                          : "text-muted-foreground",
                      )}
                    />
                  </button>
                ))}
              </div>
            )}
            {q.kind === "choice" && (
              <div className="flex flex-wrap gap-2">
                {(q.options ?? []).map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={answers[q.id] === o}
                    onClick={() => set(q.id, o)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-sm hover:bg-accent/50",
                      answers[q.id] === o &&
                        "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            {q.kind === "text" && (
              <Textarea
                aria-label={q.text}
                rows={3}
                value={String(answers[q.id] ?? "")}
                onChange={(e) => set(q.id, e.target.value)}
              />
            )}
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={missing.length > 0 || pending}
            onClick={() =>
              start(async () => {
                const r = await answerSurvey({
                  surveyId,
                  answers: Object.entries(answers).map(
                    ([questionId, value]) => ({ questionId, value }),
                  ),
                })
                if (!r.ok) return void toast.error(r.error)
                setSent(true)
                toast.success("Survey sent")
              })
            }
          >
            Send answers
          </Button>
          {missing.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {missing.length} question{missing.length === 1 ? "" : "s"} still
              to answer
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
