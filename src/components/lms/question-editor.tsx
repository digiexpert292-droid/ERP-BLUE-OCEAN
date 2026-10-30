"use client"

import { useState } from "react"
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
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { Question, QuestionType } from "@/lib/mock/lms"
import { cn } from "@/lib/utils"

const types: QuestionType[] = [
  "Multiple choice",
  "True / false",
  "Short answer",
]
const difficulties: Question["difficulty"][] = ["Easy", "Medium", "Hard"]

type QuestionEditorProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  units: string[]
  onSave: (q: Question) => void
}

/** Add a question to the bank: MCQ (2–6 options), true/false, or short answer. */
export function QuestionEditor({
  open,
  onOpenChange,
  courseId,
  units,
  onSave,
}: QuestionEditorProps) {
  const [type, setType] = useState<QuestionType>("Multiple choice")
  const [unit, setUnit] = useState<string | null>(units[0] ?? null)
  const [text, setText] = useState("")
  const [options, setOptions] = useState(["", "", "", ""])
  const [answer, setAnswer] = useState(0)
  const [marks, setMarks] = useState("2")
  const [difficulty, setDifficulty] = useState<Question["difficulty"]>("Easy")

  const opts = type === "True / false" ? ["True", "False"] : options
  const needsOptions = type !== "Short answer"
  const valid =
    !!unit &&
    text.trim().length >= 5 &&
    Number(marks) > 0 &&
    (!needsOptions || (opts.every((o) => o.trim()) && answer < opts.length))

  function reset() {
    setText("")
    setOptions(["", "", "", ""])
    setAnswer(0)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add question</DialogTitle>
          <DialogDescription>
            Objective questions are marked automatically; short answers by the
            trainer.
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="qe-type">Type</FieldLabel>
            <Select
              value={type}
              items={types.map((t) => ({ value: t, label: t }))}
              onValueChange={(v) => {
                if (v) {
                  setType(v as QuestionType)
                  setAnswer(0)
                }
              }}
            >
              <SelectTrigger id="qe-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {types.map((t) => (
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

          {needsOptions && (
            <fieldset className="grid gap-2 sm:col-span-2">
              <legend className="mb-1 text-sm font-medium">
                Options — tap the circle to mark the right answer
              </legend>
              {opts.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Mark option ${i + 1} as correct`}
                    aria-pressed={answer === i}
                    onClick={() => setAnswer(i)}
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full ring-1 ring-border",
                      answer === i && "bg-success text-white ring-success",
                    )}
                  >
                    {answer === i ? (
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
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </div>
              ))}
              {type === "Multiple choice" && options.length < 6 && (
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!valid}
            onClick={() => {
              onSave({
                id: `q-new-${Date.now()}`,
                courseId,
                unit: unit!,
                type,
                text: text.trim(),
                options: needsOptions ? opts.map((o) => o.trim()) : undefined,
                answer: needsOptions ? answer : undefined,
                marks: Number(marks),
                difficulty,
              })
              reset()
              onOpenChange(false)
            }}
          >
            Add to bank
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
