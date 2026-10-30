"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudCheck,
  Send,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import type { Question } from "@/lib/mock/lms"
import { cn } from "@/lib/utils"

type Answers = Record<string, number | string>
type Saved = { startedAt: number; answers: Answers; submittedAt?: number }

// Attempt state lives in this browser (autosave) until the API stores attempts.
// In the backend phase answers are marked on the server; the answer key never ships to students.
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function useSaved(key: string): [Saved | null, (s: Saved) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    () => null,
  )
  const save = (s: Saved) => {
    try {
      localStorage.setItem(key, JSON.stringify(s))
    } catch {}
    listeners.forEach((l) => l())
  }
  return [raw ? (JSON.parse(raw) as Saved) : null, save]
}

function mark(questions: Question[], answers: Answers) {
  let score = 0
  let pending = 0
  for (const q of questions) {
    if (q.type === "Short answer") pending += q.marks
    else if (answers[q.id] === q.answer) score += q.marks
  }
  return { score, pending }
}

type QuizAttemptProps = {
  quizId: string
  title: string
  timeLimit: number
  showResultsNow: boolean
  questions: Question[]
  backHref: string
}

export function QuizAttempt({
  quizId,
  title,
  timeLimit,
  showResultsNow,
  questions,
  backHref,
}: QuizAttemptProps) {
  const [saved, save] = useSaved(`bo-quiz-${quizId}`)
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const total = questions.reduce((n, q) => n + q.marks, 0)

  const running = !!saved && !saved.submittedAt
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [running])

  const remaining =
    saved && now
      ? Math.max(0, saved.startedAt + timeLimit * 60_000 - now)
      : timeLimit * 60_000
  const answers = saved?.answers ?? {}
  const answered = questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== "",
  ).length

  function submit() {
    if (!saved) return
    save({ ...saved, submittedAt: Date.now() })
    setConfirming(false)
  }

  // Time is up: submit automatically with whatever was answered.
  useEffect(() => {
    if (running && now && remaining === 0)
      save({ ...saved!, submittedAt: Date.now() })
  }, [running, now, remaining, saved, save])

  if (!saved) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="grid gap-4 text-center">
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul className="grid gap-1 text-sm text-muted-foreground">
            <li>
              {questions.length} questions · {total} marks
            </li>
            <li>
              {timeLimit} minutes — the quiz submits itself when time runs out
            </li>
            <li>Answers save automatically; you can leave and come back</li>
          </ul>
          <Button
            size="lg"
            className="mx-auto"
            onClick={() => save({ startedAt: Date.now(), answers: {} })}
          >
            Start quiz
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (saved.submittedAt) {
    const { score, pending } = mark(questions, answers)
    return (
      <Card className="mx-auto max-w-xl">
        <CardContent className="grid gap-4 text-center">
          <CheckCircle2 className="mx-auto size-12 text-success" />
          <h2 className="text-lg font-semibold">Quiz submitted</h2>
          {showResultsNow ? (
            <>
              <p className="text-4xl font-semibold tabular-nums">
                {score}
                <span className="text-lg text-muted-foreground">
                  /{total - pending}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Score on objective questions.
                {pending > 0 &&
                  ` ${pending} marks of short answers will be added after your trainer marks them.`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Your trainer publishes results after checking. You will get a
              notification.
            </p>
          )}
          <Button
            variant="outline"
            className="mx-auto"
            nativeButton={false}
            render={<Link href={backHref} />}
          >
            Back to quizzes
          </Button>
        </CardContent>
      </Card>
    )
  }

  const q = questions[index]!
  const mm = Math.floor(remaining / 60_000)
  const ss = Math.floor((remaining % 60_000) / 1000)
  const low = remaining < 60_000

  function answer(value: number | string) {
    save({ ...saved!, answers: { ...answers, [q.id]: value } })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <Card>
        <CardContent className="grid gap-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Question {index + 1} of {questions.length} · {q.marks} mark
              {q.marks > 1 ? "s" : ""}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-success">
              <CloudCheck className="size-3.5" /> Saved
            </span>
          </div>
          <h2 className="text-lg font-medium">{q.text}</h2>

          {q.options ? (
            <div
              className="grid gap-2"
              role="radiogroup"
              aria-label="Answer options"
            >
              {q.options.map((o, k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={answers[q.id] === k}
                  onClick={() => answer(k)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 text-left text-sm transition-colors hover:bg-muted/50",
                    answers[q.id] === k &&
                      "border-primary bg-wave-50 ring-1 ring-primary dark:bg-wave-400/10",
                  )}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                    {String.fromCharCode(65 + k)}
                  </span>
                  {o}
                </button>
              ))}
            </div>
          ) : (
            <Textarea
              rows={6}
              aria-label="Your answer"
              placeholder="Type your answer"
              value={(answers[q.id] as string) ?? ""}
              onChange={(e) => answer(e.target.value)}
            />
          )}

          <div className="flex justify-between gap-2">
            <Button
              variant="outline"
              disabled={index === 0}
              onClick={() => setIndex((i) => i - 1)}
            >
              <ChevronLeft /> Previous
            </Button>
            {index < questions.length - 1 ? (
              <Button onClick={() => setIndex((i) => i + 1)}>
                Next <ChevronRight />
              </Button>
            ) : (
              <Button onClick={() => setConfirming(true)}>
                <Send /> Submit
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="h-fit lg:sticky lg:top-20">
        <CardContent className="grid gap-4">
          <div
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl py-3 text-2xl font-semibold tabular-nums",
              low ? "bg-destructive/10 text-destructive" : "bg-muted",
            )}
            role="timer"
            aria-live={low ? "assertive" : "off"}
          >
            <Clock className="size-5" />
            {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {answered} of {questions.length} answered
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {questions.map((x, i) => {
              const done = answers[x.id] !== undefined && answers[x.id] !== ""
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Question ${i + 1}${done ? ", answered" : ""}`}
                  className={cn(
                    "grid aspect-square place-items-center rounded-md text-xs font-medium ring-1 ring-border",
                    done && "bg-ocean-500 text-white ring-ocean-500",
                    i === index && "ring-2 ring-navy-700 dark:ring-wave-400",
                  )}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <Send /> Submit quiz
          </Button>
        </CardContent>
      </Card>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Submit your answers?</DialogTitle>
            <DialogDescription>
              You cannot change them after submitting.
            </DialogDescription>
          </DialogHeader>
          {answered < questions.length && (
            <p className="flex items-center gap-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">
              <AlertTriangle className="size-4" /> {questions.length - answered}{" "}
              question(s) not answered.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep working
            </Button>
            <Button onClick={submit}>Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
