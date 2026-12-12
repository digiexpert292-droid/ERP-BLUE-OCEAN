"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudAlert,
  CloudCheck,
  Loader2,
  MinusCircle,
  Send,
  ShieldAlert,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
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
import { AnswerInput } from "@/components/lms/quiz-answer-input"
import { manualTypes, type Response } from "@/lib/lms-rules"
import { formatDate } from "@/lib/time"
import { cn } from "@/lib/utils"
import {
  recordTabSwitch,
  saveAnswer,
  startAttempt,
  submitAttempt,
} from "@/server/modules/lms/actions"
import type {
  AttemptResult,
  MyQuizView,
  ReviewItem,
} from "@/server/modules/lms/attempts"

const isAnswered = (v: Response | undefined) =>
  v !== undefined &&
  v !== null &&
  v !== "" &&
  !(Array.isArray(v) && v.length === 0) &&
  !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)

/** Typed answers save after a pause; picks save straight away. */
const TYPING_DELAY_MS = 800

/** A student's quiz: start, the running attempt, then results. */
export function QuizAttempt({ quiz }: { quiz: MyQuizView }) {
  if (quiz.current) return <Runner quiz={quiz} current={quiz.current} />
  return <Overview quiz={quiz} />
}

// ---------- Before and after ----------

function Overview({ quiz: q }: { quiz: MyQuizView }) {
  const router = useRouter()
  const [starting, startTransition] = useTransition()
  const minutes = q.timeLimit + q.extraMinutes
  const o = q.options

  function start() {
    startTransition(async () => {
      const result = await startAttempt({ quizId: q.id })
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      if (o.lockdown)
        document.documentElement.requestFullscreen?.().catch(() => {})
      router.refresh()
    })
  }

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <Card>
        <CardContent className="grid gap-4 text-center">
          <ul className="grid gap-1 text-sm text-muted-foreground">
            <li>
              {q.questions} questions
              {q.marks !== undefined ? ` · ${q.marks} marks` : ""}
            </li>
            <li>
              {minutes} minutes
              {q.extraMinutes
                ? ` (includes ${q.extraMinutes} extra for you)`
                : ""}{" "}
              — the quiz submits itself when time runs out
            </li>
            {o.perQuestionSeconds && (
              <li>{o.perQuestionSeconds} seconds for each question</li>
            )}
            {o.negative > 0 && (
              <li>
                Wrong answers lose {o.negative * 100}% of the question&apos;s
                marks; unanswered ones lose nothing
              </li>
            )}
            {o.lockdown && (
              <li>
                Stay on this tab — leaving it is recorded for your trainer
              </li>
            )}
            <li>
              Attempts: {q.attemptsUsed} of {q.maxAttempts} used
            </li>
          </ul>
          {q.canStart ? (
            <Button
              size="lg"
              className="mx-auto"
              disabled={starting}
              onClick={start}
            >
              {starting && <Loader2 className="animate-spin" />}
              {q.attemptsUsed ? "Start another attempt" : "Start quiz"}
            </Button>
          ) : (
            <p className="text-sm">
              {q.state === "Upcoming"
                ? `Opens ${formatDate(q.opens, { weekday: "long", day: "numeric", month: "long" })}.`
                : q.state === "Closed"
                  ? "This quiz has closed."
                  : "You have used all your attempts."}
            </p>
          )}
        </CardContent>
      </Card>

      {q.attemptsUsed > 0 && !q.resultsShown && (
        <Card>
          <CardContent className="flex items-center gap-3 text-sm text-muted-foreground">
            <CheckCircle2 className="size-5 shrink-0 text-success" />
            Submitted. Your results show here once the quiz closes.
          </CardContent>
        </Card>
      )}
      {[...q.results].reverse().map((r) => (
        <ResultCard key={r.attemptNo} result={r} many={q.maxAttempts > 1} />
      ))}
      <Button
        variant="outline"
        className="mx-auto"
        nativeButton={false}
        render={<Link href="/student/quizzes" />}
      >
        Back to quizzes
      </Button>
    </div>
  )
}

const reviewIcon: Record<ReviewItem["state"], React.ReactNode> = {
  Right: <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />,
  "Partly right": (
    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-warning" />
  ),
  Wrong: <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />,
  "Not answered": (
    <MinusCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
  ),
  "To mark": <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />,
}

function ResultCard({
  result: r,
  many,
}: {
  result: AttemptResult
  many: boolean
}) {
  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">
            {many ? `Attempt ${r.attemptNo}` : "Your result"}
          </h2>
          <span className="text-xs text-muted-foreground">
            Submitted{" "}
            {formatDate(r.submitted, { day: "numeric", month: "short" })}
          </span>
        </div>
        <p className="text-4xl font-semibold tabular-nums">
          {r.score}
          <span className="text-lg text-muted-foreground">/{r.max}</span>
        </p>
        {r.pendingManual > 0 && (
          <p className="text-sm text-muted-foreground">
            {r.pendingManual} written answer(s) will be added after your trainer
            marks them.
          </p>
        )}
        {r.review && (
          <ol className="divide-y border-t">
            {r.review.map((item, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5 text-sm">
                {reviewIcon[item.state]}
                <span className="min-w-0 flex-1 whitespace-pre-line">
                  {i + 1}. {item.text}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {item.state === "To mark"
                    ? "To mark"
                    : `${item.marks ?? 0}/${item.max}`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}

// ---------- The running attempt ----------

type Current = NonNullable<MyQuizView["current"]>
type SaveState = "saved" | "saving" | "failed"

function Runner({ quiz, current }: { quiz: MyQuizView; current: Current }) {
  const router = useRouter()
  const { questions, sections } = current
  const o = quiz.options
  const deadline = new Date(current.deadline).getTime()

  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, Response>>(
    current.answers,
  )
  // Refreshed every second: time left overall and on the shown question.
  const [clock, setClock] = useState(() => ({
    remaining: Math.max(0, deadline - Date.now()),
    onQuestion: current.seconds[questions[0]!.id] ?? 0,
  }))
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const [tabSwitches, setTabSwitches] = useState(current.tabSwitches)
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Seconds spent per question: what the server has, plus the current visit.
  const spent = useRef<Record<string, number>>({ ...current.seconds })
  const visit = useRef({ id: questions[0]!.id, since: 0 })
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const pending = useRef<Record<string, Response>>({})
  const finished = useRef(false)
  const autoSubmitted = useRef(false)

  const q = questions[index]!

  /** Seconds on a question so far (handlers and timers only). */
  const secondsOn = useCallback((id: string) => {
    const v = visit.current
    const extra = v.id === id && v.since ? (Date.now() - v.since) / 1000 : 0
    return Math.round((spent.current[id] ?? 0) + extra)
  }, [])

  const send = useCallback(
    async (questionId: string) => {
      if (!(questionId in pending.current)) return
      const response = pending.current[questionId]!
      delete pending.current[questionId]
      setSaveState("saving")
      const result = await saveAnswer({
        attemptId: current.id,
        questionId,
        response,
        seconds: secondsOn(questionId),
      })
      if (result.ok) {
        if (!Object.keys(pending.current).length) setSaveState("saved")
      } else {
        setSaveState("failed")
        toast.error(result.error)
      }
    },
    [current.id, secondsOn],
  )

  /** Sends every answer still waiting. */
  const flush = useCallback(async () => {
    for (const id of Object.keys(timers.current))
      clearTimeout(timers.current[id])
    timers.current = {}
    await Promise.all(Object.keys(pending.current).map(send))
  }, [send])

  const submit = useCallback(async () => {
    if (finished.current) return
    finished.current = true
    setSubmitting(true)
    await flush()
    const result = await submitAttempt({ attemptId: current.id })
    if (!result.ok) {
      finished.current = false
      setSubmitting(false)
      toast.error(result.error)
      // The server's state wins (e.g. the attempt was already closed).
      router.refresh()
      return
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    toast.success("Quiz submitted")
    router.refresh()
  }, [current.id, flush, router])

  // The first question is on screen from the moment the runner mounts.
  useEffect(() => {
    visit.current.since = Date.now()
  }, [])

  useEffect(() => {
    const t = setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now())
      setClock({ remaining, onQuestion: secondsOn(visit.current.id) })
      // Time is up: submit with whatever was saved.
      if (remaining === 0 && !autoSubmitted.current) {
        autoSubmitted.current = true
        void submit()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [deadline, secondsOn, submit])

  // Lockdown: leaving the tab or full screen is recorded for the trainer.
  useEffect(() => {
    if (!o.lockdown) return
    const onHide = async () => {
      if (document.visibilityState !== "hidden" || finished.current) return
      const result = await recordTabSwitch({ attemptId: current.id })
      if (result.ok) setTabSwitches(result.data.tabSwitches)
    }
    const onFullscreen = () => {
      if (!document.fullscreenElement && !finished.current)
        void recordTabSwitch({ attemptId: current.id, kind: "FULLSCREEN_EXIT" })
    }
    document.addEventListener("visibilitychange", onHide)
    document.addEventListener("fullscreenchange", onFullscreen)
    return () => {
      document.removeEventListener("visibilitychange", onHide)
      document.removeEventListener("fullscreenchange", onFullscreen)
    }
  }, [o.lockdown, current.id])

  function goTo(i: number) {
    spent.current[q.id] = secondsOn(q.id)
    const next = questions[i]!.id
    visit.current = { id: next, since: Date.now() }
    setIndex(i)
    setClock((c) => ({ ...c, onQuestion: spent.current[next] ?? 0 }))
  }

  const { remaining } = clock
  const qLeft = o.perQuestionSeconds
    ? Math.max(0, o.perQuestionSeconds - clock.onQuestion)
    : null
  const qExpired = qLeft === 0

  function answer(value: Response) {
    if (qExpired) return
    setAnswers((a) => ({ ...a, [q.id]: value }))
    pending.current[q.id] = value
    setSaveState("saving")
    clearTimeout(timers.current[q.id])
    const typed = typeof value === "string"
    if (!typed) return void send(q.id)
    const id = q.id
    timers.current[id] = setTimeout(() => {
      delete timers.current[id]
      void send(id)
    }, TYPING_DELAY_MS)
  }

  const answered = questions.filter((x) => isAnswered(answers[x.id])).length
  const mm = Math.floor(remaining / 60_000)
  const ss = Math.floor((remaining % 60_000) / 1000)
  const low = remaining < 60_000
  const section = sections.find((s) => s.questionIds.includes(q.id))

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <Card>
        <CardContent className="grid gap-5">
          {section && (
            <p className="text-xs font-semibold tracking-wider text-ocean-500 uppercase dark:text-wave-400">
              {section.title}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              Question {index + 1} of {questions.length} · {q.marks} mark
              {q.marks > 1 ? "s" : ""}
              {manualTypes.includes(q.type) && " · marked by your trainer"}
            </span>
            <span className="flex items-center gap-3">
              {qLeft !== null && (
                <span
                  className={cn(
                    "tabular-nums",
                    qExpired ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {qExpired ? "Time is up for this question" : `${qLeft}s left`}
                </span>
              )}
              <SaveIndicator state={saveState} />
            </span>
          </div>
          <h2 className="text-lg font-medium whitespace-pre-line">{q.text}</h2>

          <fieldset disabled={qExpired || submitting} className="contents">
            <AnswerInput q={q} value={answers[q.id]} onChange={answer} />
          </fieldset>

          <div className="flex justify-between gap-2">
            <Button
              variant="outline"
              disabled={index === 0}
              onClick={() => goTo(index - 1)}
            >
              <ChevronLeft className="rtl:rotate-180" /> Previous
            </Button>
            {index < questions.length - 1 ? (
              <Button onClick={() => goTo(index + 1)}>
                Next <ChevronRight className="rtl:rotate-180" />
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
          {o.lockdown && (
            <p
              className={cn(
                "flex items-center justify-center gap-1.5 text-xs",
                tabSwitches ? "text-warning" : "text-muted-foreground",
              )}
            >
              <ShieldAlert className="size-3.5" /> Tab switches: {tabSwitches}
            </p>
          )}
          <div className="grid grid-cols-5 gap-1.5">
            {questions.map((x, i) => {
              const done = isAnswered(answers[x.id])
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => goTo(i)}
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
            <Button disabled={submitting} onClick={() => void submit()}>
              {submitting && <Loader2 className="animate-spin" />}
              Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "saving")
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Saving
      </span>
    )
  if (state === "failed")
    return (
      <span className="inline-flex items-center gap-1 text-xs text-destructive">
        <CloudAlert className="size-3.5" /> Not saved
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 text-xs text-success">
      <CloudCheck className="size-3.5" /> Saved
    </span>
  )
}
