"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus, Save, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/shared/status-badge"
import { QuestionEditor } from "@/components/lms/question-editor"
import {
  QuizAdvancedSettings,
  type ExtraTime,
} from "@/components/lms/quiz-advanced-settings"
import { defaultQuizOptions, type Question } from "@/lib/lms-rules"
import { addDays } from "@/lib/time"
import { cn } from "@/lib/utils"
import { saveQuestion, saveQuiz } from "@/server/modules/lms/actions"
import type { QuizBatch, QuizDetail } from "@/server/modules/lms/quizzes"

/** New quiz, or edit one (`initial`), built from the batch's question bank. */
export function QuizBuilder({
  batches,
  questions: bankFromServer,
  mode,
  backHref,
  today,
  initial,
}: {
  batches: QuizBatch[]
  questions: Question[]
  /** Trainers send quizzes for approval; admins and coordinators publish. */
  mode: "admin" | "trainer"
  backHref: string
  today: string
  initial?: QuizDetail
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  /** Questions added from here, until the page reloads the bank. */
  const [added, setAdded] = useState<Question[]>([])
  const [title, setTitle] = useState(initial?.title ?? "")
  const [batchId, setBatchId] = useState<string | null>(
    initial?.batchId ?? batches[0]?.id ?? null,
  )
  const [timeLimit, setTimeLimit] = useState(String(initial?.timeLimit ?? 15))
  const [attempts, setAttempts] = useState(String(initial?.maxAttempts ?? 1))
  const [opens, setOpens] = useState(initial?.opens ?? addDays(today, 1))
  const [closes, setCloses] = useState(initial?.closes ?? addDays(today, 4))
  const [shuffle, setShuffle] = useState(initial?.shuffle ?? true)
  const [instantResults, setInstantResults] = useState(
    initial?.resultsImmediate ?? true,
  )
  const [picked, setPicked] = useState<string[]>(
    initial?.questions.map((q) => q.id) ?? [],
  )
  const [options, setOptions] = useState(initial?.options ?? defaultQuizOptions)
  const [extra, setExtra] = useState<ExtraTime[]>(
    initial?.accommodations.map((a) => ({
      studentId: a.studentId,
      minutes: String(a.extraMinutes),
    })) ?? [],
  )
  const [adding, setAdding] = useState(false)

  const bank = [
    ...bankFromServer,
    ...added.filter((q) => !bankFromServer.some((b) => b.id === q.id)),
    // Questions already on the quiz stay listed even if archived since.
    ...(initial?.questions ?? []).filter(
      (q) =>
        !bankFromServer.some((b) => b.id === q.id) &&
        !added.some((a) => a.id === q.id),
    ),
  ]
  const batch = batches.find((b) => b.id === batchId)
  const available = bank.filter((q) => q.courseId === batch?.courseId)
  const chosen = picked
    .map((id) => available.find((q) => q.id === id))
    .filter((q): q is Question => !!q)
  const total = chosen.reduce((n, q) => n + q.marks, 0)
  const locked = !!initial?.started
  const missing = [
    title.trim().length < 3 && "Add a title",
    !batch && "Choose a batch",
    !chosen.length && "Pick at least one question",
    closes < opens && "Close date must not be before the open date",
    !(Number(timeLimit) > 0) && "Set a time limit",
    options.draw &&
      options.draw > chosen.length &&
      "Draw no more questions than chosen",
  ].filter(Boolean) as string[]

  function save(intent: "draft" | "submit") {
    startTransition(async () => {
      const result = await saveQuiz({
        id: initial?.id,
        batchId,
        title,
        timeLimit: Number(timeLimit),
        maxAttempts: Number(attempts),
        opens,
        closes,
        shuffle,
        resultsImmediate: instantResults,
        questionIds: chosen.map((q) => q.id),
        options,
        accommodations: extra
          .filter((e) => Number(e.minutes) > 0)
          .map((e) => ({
            studentId: e.studentId,
            extraMinutes: Number(e.minutes),
          })),
        intent,
      })
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        // Most fields have no message of their own here, so say which it is.
        toast.error(
          Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
        )
        return
      }
      const status = result.data.status
      toast.success(
        status === "Draft"
          ? "Quiz saved as draft"
          : status === "Pending approval"
            ? "Quiz sent to the coordinator for approval"
            : "Quiz published",
        {
          description:
            status === "Published"
              ? `Students in ${batch!.code} see it when it opens.`
              : undefined,
        },
      )
      router.push(`${backHref}/${result.data.id}`)
      router.refresh()
    })
  }

  async function addQuestion(draft: Question): Promise<boolean> {
    const result = await saveQuestion({ ...draft, id: undefined })
    if (!result.ok) {
      toast.error(result.error)
      return false
    }
    const q = { ...draft, id: result.data.id }
    setAdded((list) => [...list, q])
    setPicked((p) => [...p, q.id])
    toast.success("Question added to the bank and picked")
    return true
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="grid content-start gap-4">
        <Card className="h-fit">
          <CardContent className="grid gap-4">
            <h2 className="font-semibold">Settings</h2>
            <Field>
              <FieldLabel htmlFor="qz-title">Title</FieldLabel>
              <Input
                id="qz-title"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Networking Basics"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="qz-batch">Batch</FieldLabel>
              <Select
                value={batchId}
                items={batches.map((b) => ({ value: b.id, label: b.code }))}
                disabled={!!initial}
                onValueChange={(v) => {
                  setBatchId(v)
                  setPicked([])
                  setExtra([])
                }}
              >
                <SelectTrigger id="qz-batch" className="w-full">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="qz-time">Time limit (min)</FieldLabel>
                <Input
                  id="qz-time"
                  inputMode="numeric"
                  value={timeLimit}
                  onChange={(e) =>
                    setTimeLimit(e.target.value.replace(/\D/g, "").slice(0, 3))
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="qz-att">Attempts</FieldLabel>
                <Input
                  id="qz-att"
                  inputMode="numeric"
                  value={attempts}
                  onChange={(e) =>
                    setAttempts(
                      e.target.value.replace(/\D/g, "").slice(0, 2) || "1",
                    )
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="qz-open">Opens</FieldLabel>
                <Input
                  id="qz-open"
                  type="date"
                  value={opens}
                  onChange={(e) => setOpens(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="qz-close">Closes</FieldLabel>
                <Input
                  id="qz-close"
                  type="date"
                  value={closes}
                  onChange={(e) => setCloses(e.target.value)}
                />
                <FieldError
                  errors={errors.closes?.map((message) => ({ message }))}
                />
              </Field>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Shuffle question order</span>
              <Switch checked={shuffle} onCheckedChange={setShuffle} />
            </label>
            <Field orientation="horizontal">
              <div className="flex-1">
                <FieldLabel htmlFor="qz-results">
                  Show results immediately
                </FieldLabel>
                <FieldDescription>
                  Off: students see their marks once the quiz has closed.
                </FieldDescription>
              </div>
              <Switch
                id="qz-results"
                checked={instantResults}
                onCheckedChange={setInstantResults}
              />
            </Field>
          </CardContent>
        </Card>
        <QuizAdvancedSettings
          value={options}
          onChange={setOptions}
          extra={extra}
          onExtraChange={setExtra}
          chosenCount={chosen.length}
          students={(batch?.students ?? []).map((s) => ({
            value: s.id,
            label: s.name,
          }))}
        />
      </div>

      <div className="grid content-start gap-4">
        <Card className="gap-0 p-0">
          <div className="flex flex-wrap items-center gap-3 border-b p-4">
            <div>
              <h2 className="font-semibold">Questions from the bank</h2>
              <p className="text-xs text-muted-foreground">
                {chosen.length} selected · {total} marks
                {locked && " · fixed: students have started this quiz"}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={!batch || locked}
              onClick={() => setAdding(true)}
            >
              <Plus /> New question
            </Button>
          </div>
          <ul className="divide-y">
            {available.map((q) => {
              const on = picked.includes(q.id)
              return (
                <li key={q.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 p-4 hover:bg-muted/40",
                      on && "bg-wave-50 dark:bg-wave-400/10",
                      locked && "cursor-default",
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={on}
                      disabled={locked}
                      onCheckedChange={(c) =>
                        setPicked((p) =>
                          c ? [...p, q.id] : p.filter((x) => x !== q.id),
                        )
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{q.text}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <StatusBadge status={q.type} tone="info" />
                        {q.unit} · {q.marks} mark{q.marks > 1 ? "s" : ""}
                      </p>
                    </div>
                  </label>
                </li>
              )
            })}
            {!available.length && (
              <li className="p-8 text-center text-sm text-muted-foreground">
                No questions for this course yet — add one.
              </li>
            )}
          </ul>
        </Card>

        {missing.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Before sending: {missing.join(" · ")}.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <Link href={initial ? `${backHref}/${initial.id}` : backHref} />
            }
          >
            Cancel
          </Button>
          {!(initial?.status === "Published" || locked) && (
            <Button
              variant="outline"
              disabled={title.trim().length < 3 || !batch || pending}
              onClick={() => save("draft")}
            >
              <Save /> Save draft
            </Button>
          )}
          <Button
            disabled={missing.length > 0 || pending}
            onClick={() => save("submit")}
          >
            <Send />{" "}
            {mode === "trainer"
              ? "Send for approval"
              : initial?.status === "Published"
                ? "Save"
                : "Publish"}
          </Button>
        </div>
      </div>

      {batch && (
        <QuestionEditor
          open={adding}
          onOpenChange={setAdding}
          courseId={batch.courseId}
          units={batch.units}
          onSave={addQuestion}
        />
      )}
    </div>
  )
}
