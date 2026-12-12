"use client"

import { Star } from "lucide-react"
import {
  surveySummary,
  type SurveyQuestion,
  type SurveyResponse,
} from "@/lib/engagement-rules"

/** Results of one survey: average stars, choice bars and comments (no names when anonymous). */
export function SurveyResults({
  questions,
  responses,
  anonymous,
}: {
  questions: SurveyQuestion[]
  responses: SurveyResponse[]
  anonymous: boolean
}) {
  if (!responses.length)
    return <p className="text-sm text-muted-foreground">No responses yet.</p>
  const summary = surveySummary(questions, responses, anonymous)
  return (
    <ol className="grid gap-4">
      {questions.map((q, i) => {
        const s = summary[i]!
        return (
          <li key={q.id} className="grid gap-1.5 text-sm">
            <p className="font-medium">
              {i + 1}. {q.text}
            </p>
            {s.average !== undefined && (
              <p className="flex items-center gap-1.5">
                <Star className="size-4 fill-warning text-warning" />
                <span className="font-semibold tabular-nums">{s.average}</span>
                <span className="text-muted-foreground">out of 5</span>
              </p>
            )}
            {s.counts && (
              <ul className="grid gap-1">
                {Object.entries(s.counts).map(([option, n]) => {
                  const pct = Math.round((n / responses.length) * 100)
                  return (
                    <li
                      key={option}
                      className="grid grid-cols-[120px_1fr_40px] items-center gap-2"
                    >
                      <span className="truncate text-muted-foreground">
                        {option}
                      </span>
                      <span className="h-2 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-ocean-500"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="text-end tabular-nums">{n}</span>
                    </li>
                  )
                })}
              </ul>
            )}
            {s.comments && (
              <ul className="grid gap-1.5">
                {s.comments.length ? (
                  s.comments.map((c, k) => (
                    <li key={k} className="rounded-lg bg-muted/60 p-2">
                      “{c.text}”
                      {c.by && (
                        <span className="text-muted-foreground"> — {c.by}</span>
                      )}
                    </li>
                  ))
                ) : (
                  <li className="text-muted-foreground">No comments.</li>
                )}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
