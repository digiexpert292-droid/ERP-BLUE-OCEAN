"use client"

import { useState, useTransition } from "react"
import { CheckCircle2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  difficulties,
  manualTypes,
  markAnswer,
  optionTypes,
  questionTypes,
  type Question,
  type QuestionType,
} from "@/lib/lms-rules"
import { cn } from "@/lib/utils"

const lines = (s: string) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)

type QuestionEditorProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  units: string[]
  /** A question to edit; absent to add one. */
  initial?: Question
  /**
   * Keeps the question; resolve false to keep the dialog open (e.g. the
   * server refused it).
   */
  onSave: (q: Question) => void | Promise<boolean>
}

/** Add or edit a question of any type; objective types are marked automatically. */
export function QuestionEditor(props: QuestionEditorProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {props.open && <EditorForm {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function EditorForm({
  onOpenChange,
  courseId,
  units,
  initial: q,
  onSave,
}: QuestionEditorProps) {
  const [saving, startTransition] = useTransition()
  const [type, setType] = useState<QuestionType>(q?.type ?? "Multiple choice")
  const [unit, setUnit] = useState<string | null>(q?.unit ?? units[0] ?? null)
  const [text, setText] = useState(q?.text ?? "")
  const [options, setOptions] = useState(
    q?.options && q.type !== "True / false" ? q.options : ["", "", "", ""],
  )
  // A new question starts with no right answer marked, so one is chosen on purpose.
  const [answer, setAnswer] = useState(q?.answer ?? -1)
  const [answers, setAnswers] = useState<number[]>(q?.answers ?? [])
  const [accepted, setAccepted] = useState(q?.accepted?.join("\n") ?? "")
  const [pairs, setPairs] = useState<[string, string][]>(
    q?.pairs ?? [
      ["", ""],
      ["", ""],
    ],
  )
  const [order, setOrder] = useState(q?.order?.join("\n") ?? "")
  const [value, setValue] = useState(q?.numeric ? String(q.numeric.value) : "")
  const [tolerance, setTolerance] = useState(String(q?.numeric?.tolerance ?? 0))
  const [tags, setTags] = useState(q?.tags?.join(", ") ?? "")
  const [outcome, setOutcome] = useState(q?.outcome ?? "")
  const [marks, setMarks] = useState(String(q?.marks ?? 2))
  const [difficulty, setDifficulty] = useState<Question["difficulty"]>(
    q?.difficulty ?? "Easy",
  )
  const [tryAnswer, setTryAnswer] = useState("")

  const opts = type === "True / false" ? ["True", "False"] : options
  const usesOptions = optionTypes.includes(type)

  const draft: Question = {
    id: q?.id ?? "",
    courseId,
    unit: unit ?? "",
    type,
    text: text.trim(),
    options: usesOptions ? opts.map((o) => o.trim()) : undefined,
    answer:
      type === "Multi-select" ? undefined : usesOptions ? answer : undefined,
    answers: type === "Multi-select" ? answers : undefined,
    accepted: type === "Fill in the blank" ? lines(accepted) : undefined,
    pairs:
      type === "Matching"
        ? pairs.filter(([a, b]) => a.trim() && b.trim())
        : undefined,
    order: type === "Ordering" ? lines(order) : undefined,
    numeric:
      type === "Numeric"
        ? { value: Number(value), tolerance: Number(tolerance) || 0 }
        : undefined,
    tags: tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    outcome: outcome.trim() || undefined,
    marks: Number(marks),
    difficulty,
  }

  const typeValid = {
    "Multiple choice":
      opts.every((o) => o.trim()) && answer >= 0 && answer < opts.length,
    "True / false": answer >= 0 && answer < opts.length,
    "Multi-select": opts.every((o) => o.trim()) && answers.length > 0,
    "Fill in the blank": lines(accepted).length > 0,
    Matching: (draft.pairs?.length ?? 0) >= 2,
    Ordering: lines(order).length >= 2,
    Numeric: value.trim() !== "" && Number.isFinite(Number(value)),
    "Short answer": true,
    Essay: true,
    "File response": true,
  }[type]
  const valid =
    !!unit && text.trim().length >= 5 && Number(marks) > 0 && typeValid
  const preview =
    (type === "Fill in the blank" || type === "Numeric") && tryAnswer.trim()
      ? markAnswer(draft, tryAnswer)
      : null

  function save() {
    startTransition(async () => {
      const kept = await onSave(draft)
      if (kept !== false) onOpenChange(false)
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{q ? "Edit question" : "Add question"}</DialogTitle>
        <DialogDescription>
          Objective questions are marked automatically; short answers, essays
          and file responses by the trainer.
        </DialogDescription>
      </DialogHeader>
      <div className="grid max-h-[60vh] gap-4 overflow-y-auto pe-1 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="qe-type">Type</FieldLabel>
          <Select
            value={type}
            items={questionTypes.map((t) => ({ value: t, label: t }))}
            onValueChange={(v) => {
              if (v) {
                setType(v as QuestionType)
                setAnswer(0)
                setAnswers([0])
              }
            }}
          >
            <SelectTrigger id="qe-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {questionTypes.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="qe-unit">Unit</FieldLabel>
          <Select
            value={unit}
            items={units.map((u) => ({ value: u, label: u }))}
            onValueChange={setUnit}
          >
            <SelectTrigger id="qe-unit" className="w-full">
              <SelectValue placeholder="Select unit" />
            </SelectTrigger>
            <SelectContent>
              {units.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="qe-text">Question</FieldLabel>
          <Textarea
            id="qe-text"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>

        {usesOptions && (
          <fieldset className="grid gap-2 sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">
              {type === "Multi-select"
                ? "Options — tick every right answer"
                : "Options — tap the circle to mark the right answer"}
            </legend>
            {opts.map((o, i) => {
              const right =
                type === "Multi-select" ? answers.includes(i) : answer === i
              return (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Mark option ${i + 1} as correct`}
                    aria-pressed={right}
                    onClick={() =>
                      type === "Multi-select"
                        ? setAnswers((a) =>
                            a.includes(i)
                              ? a.filter((x) => x !== i)
                              : [...a, i],
                          )
                        : setAnswer(i)
                    }
                    className={cn(
                      "grid size-7 shrink-0 place-items-center ring-1 ring-border",
                      type === "Multi-select" ? "rounded-md" : "rounded-full",
                      right && "bg-success text-white ring-success",
                    )}
                  >
                    {right ? (
                      <CheckCircle2 className="size-4" />
                    ) : (
                      <span className="text-xs">
                        {String.fromCharCode(65 + i)}
                      </span>
                    )}
                  </button>
                  {type === "True / false" ? (
                    <span className="text-sm">{o}</span>
                  ) : (
                    <>
                      <Input
                        value={o}
                        aria-label={`Option ${i + 1}`}
                        onChange={(e) =>
                          setOptions((all) =>
                            all.map((x, k) => (k === i ? e.target.value : x)),
                          )
                        }
                        className="h-8"
                      />
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Remove option"
                        disabled={options.length <= 2}
                        onClick={() => {
                          setOptions((all) => all.filter((_, k) => k !== i))
                          setAnswer((a) => (a === i ? 0 : a > i ? a - 1 : a))
                          setAnswers((a) =>
                            a
                              .filter((x) => x !== i)
                              .map((x) => (x > i ? x - 1 : x)),
                          )
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </div>
              )
            })}
            {type !== "True / false" && options.length < 6 && (
              <Button
                size="sm"
                variant="ghost"
                className="w-fit"
                onClick={() => setOptions((o) => [...o, ""])}
              >
                <Plus /> Option
              </Button>
            )}
          </fieldset>
        )}

        {type === "Fill in the blank" && (
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="qe-accepted">Accepted answers</FieldLabel>
            <Textarea
              id="qe-accepted"
              rows={3}
              value={accepted}
              onChange={(e) => setAccepted(e.target.value)}
            />
            <FieldDescription>
              One per line. Capitals and extra spaces are ignored.
            </FieldDescription>
          </Field>
        )}

        {type === "Matching" && (
          <fieldset className="grid gap-2 sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">Pairs</legend>
            {pairs.map(([a, b], i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  aria-label={`Left item ${i + 1}`}
                  className="h-8"
                  value={a}
                  onChange={(e) =>
                    setPairs((p) =>
                      p.map((x, k) => (k === i ? [e.target.value, x[1]] : x)),
                    )
                  }
                />
                <span className="text-muted-foreground">→</span>
                <Input
                  aria-label={`Right item ${i + 1}`}
                  className="h-8"
                  value={b}
                  onChange={(e) =>
                    setPairs((p) =>
                      p.map((x, k) => (k === i ? [x[0], e.target.value] : x)),
                    )
                  }
                />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Remove pair"
                  disabled={pairs.length <= 2}
                  onClick={() => setPairs((p) => p.filter((_, k) => k !== i))}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="ghost"
              className="w-fit"
              onClick={() => setPairs((p) => [...p, ["", ""]])}
            >
              <Plus /> Pair
            </Button>
          </fieldset>
        )}

        {type === "Ordering" && (
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="qe-order">Items in the right order</FieldLabel>
            <Textarea
              id="qe-order"
              rows={4}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            />
            <FieldDescription>
              One per line, first to last. Students see them shuffled.
            </FieldDescription>
          </Field>
        )}

        {type === "Numeric" && (
          <>
            <Field>
              <FieldLabel htmlFor="qe-value">Right answer</FieldLabel>
              <Input
                id="qe-value"
                inputMode="decimal"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="qe-tol">Allowed difference (±)</FieldLabel>
              <Input
                id="qe-tol"
                inputMode="decimal"
                value={tolerance}
                onChange={(e) => setTolerance(e.target.value)}
              />
            </Field>
          </>
        )}

        {manualTypes.includes(type) && (
          <p className="rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground sm:col-span-2">
            {type === "File response"
              ? "Students upload a file; the trainer marks it."
              : "The trainer marks this answer. Put any word limit in the question."}
          </p>
        )}

        {(type === "Fill in the blank" || type === "Numeric") && (
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="qe-try">Try an answer</FieldLabel>
            <Input
              id="qe-try"
              value={tryAnswer}
              onChange={(e) => setTryAnswer(e.target.value)}
            />
            {preview && (
              <FieldDescription>
                This answer would score {preview.marks} of {draft.marks}.
              </FieldDescription>
            )}
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="qe-tags">Tags</FieldLabel>
          <Input
            id="qe-tags"
            placeholder="e.g. subnetting, tcp"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="qe-outcome">Learning outcome</FieldLabel>
          <Input
            id="qe-outcome"
            placeholder="e.g. LO2"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="qe-marks">Marks</FieldLabel>
          <Input
            id="qe-marks"
            inputMode="numeric"
            value={marks}
            onChange={(e) => setMarks(e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="qe-diff">Difficulty</FieldLabel>
          <Select
            value={difficulty}
            items={difficulties.map((d) => ({ value: d, label: d }))}
            onValueChange={(v) =>
              v && setDifficulty(v as Question["difficulty"])
            }
          >
            <SelectTrigger id="qe-diff" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {difficulties.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <DialogFooter>
        {usesOptions &&
          (type === "Multi-select" ? !answers.length : answer < 0) && (
            <p className="mr-auto self-center text-sm text-muted-foreground">
              Mark the right answer to save.
            </p>
          )}
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button disabled={!valid || saving} onClick={save}>
          {saving ? "Saving…" : q ? "Save" : "Add to bank"}
        </Button>
      </DialogFooter>
    </>
  )
}
